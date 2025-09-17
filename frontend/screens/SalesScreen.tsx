import React, { useEffect, useState, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Platform,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  ActivityIndicator,
  SafeAreaView,
  Modal,
  Dimensions,
  Animated,
  Easing
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { LinearGradient } from 'expo-linear-gradient';
import { Picker } from '@react-native-picker/picker';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import Voice from '@react-native-voice/voice';
import { Productdetails, Baseurl, port, Customerdetails } from '../../commonData';

const { width } = Dimensions.get('window');
const DEBOUNCE_MS = 300;

function DataGrid({ columns, data, onRowPress, style }) {
  return (
    <View style={[styles.gridContainer, style]}>
      <View style={[styles.gridRow, styles.gridHeader]}>
        {columns.map((col) => (
          <View key={col.key} style={[styles.gridCell, { flex: col.flex || 1 }]}>
            <Text numberOfLines={1} style={styles.gridHeaderText}>{col.title}</Text>
          </View>
        ))}
      </View>

      <FlatList
        data={data}
        keyExtractor={(item, idx) => (item.id?.toString?.() || item.name || String(idx))}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.gridRow} onPress={() => onRowPress(item)}>
            {columns.map((col) => (
              <View key={col.key} style={[styles.gridCell, { flex: col.flex || 1 }]}>
                <Text numberOfLines={1} style={styles.gridCellText}>
                  {col.render ? col.render(item) : (item[col.key] ?? '')}
                </Text>
              </View>
            ))}
          </TouchableOpacity>
        )}
        style={{ maxHeight: 200 }}
        keyboardShouldPersistTaps="handled"
      />
    </View>
  );
}

export default function SalesEntryScreen() {
  const [loading, setLoading] = useState(true);
  const [isListening, setIsListening] = useState(false);
  const [voiceStatus, setVoiceStatus] = useState('');

  const [form, setForm] = useState<any>({
    customerName: '',
    customerPhone: '',
    paymentType: '',
    cashAmount: '',
    creditAmount: '',
    selectedProduct: '',
    prodid: '0',
    selectedUnit: '',
    selectedStock: 0,
    selectedGodown: '',
    GID: '0',
    gstper: 0,
    quantity: '',
    rate: '',
    size: '',
    quality: '',
    discount: '',
    laborCharge: '',
    transportNo: '',
    branchId: 1,
    godownId: 1,
    accid: 1,
  });

  const [products, setProducts] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [productUnits, setProductUnits] = useState<any[]>([]);
  const [paymentTypes, setPaymentTypes] = useState<any[]>([]);
  const [entries, setEntries] = useState<any[]>([]);

  const [productQuery, setProductQuery] = useState('');
  const [customerQuery, setCustomerQuery] = useState('');
  const [filteredProducts, setFilteredProducts] = useState<any[]>([]);
  const [filteredCustomers, setFilteredCustomers] = useState<any[]>([]);
  const [showProductGrid, setShowProductGrid] = useState(false);
  const [showCustomerGrid, setShowCustomerGrid] = useState(false);

  const voiceTargetRef = useRef<'product' | 'customer' | null>(null);
  const productTimer = useRef<number | null>(null);
  const customerTimer = useRef<number | null>(null);

  // Waveform animation - 6 bars
  const BAR_COUNT = 6;
  const barsAnim = useRef(new Array(BAR_COUNT).fill(0).map(() => new Animated.Value(6))).current;
  const animController = useRef<Animated.CompositeAnimation | null>(null);

  useEffect(() => {
    Voice.onSpeechStart = handleSpeechStart;
    Voice.onSpeechResults = handleVoiceResults;
    Voice.onSpeechError = handleVoiceError;
    Voice.onSpeechEnd = handleSpeechEnd;
    Voice.onSpeechPartialResults = handlePartialResults; // show live transcript
    Voice.onSpeechVolumeChanged = handleSpeechVolume; // receive realtime volume (if platform/library supports)
    loadAll();
    return () => {
      Voice.destroy().then(() => Voice.removeAllListeners());
      if (productTimer.current) clearTimeout(productTimer.current);
      if (customerTimer.current) clearTimeout(customerTimer.current);
      stopWave();
    };
  }, []);

  useEffect(() => {
    if (productTimer.current) clearTimeout(productTimer.current);
    productTimer.current = setTimeout(() => {
      const q = (productQuery || '').trim().toLowerCase();
      if (!q) {
        setFilteredProducts(products);
        setShowProductGrid(false);
        return;
      }
      const res = products.filter(p => 
        p.name?.toLowerCase().includes(q) || 
        p.id?.toString().toLowerCase().includes(q)
      );
      setFilteredProducts(res);
      setShowProductGrid(res.length > 0);
    }, DEBOUNCE_MS) as unknown as number;
  }, [productQuery, products]);

  useEffect(() => {
    if (customerTimer.current) clearTimeout(customerTimer.current);
    customerTimer.current = setTimeout(() => {
      const q = (customerQuery || '').trim().toLowerCase();
      if (!q) {
        setFilteredCustomers(customers);
        setShowCustomerGrid(false);
        return;
      }
      const res = customers.filter(c => 
        c.name?.toLowerCase().includes(q) || 
        c.id?.toString().toLowerCase().includes(q) ||
        c.GSTIN?.toLowerCase().includes(q)
      );
      setFilteredCustomers(res);
      setShowCustomerGrid(res.length > 0);
    }, DEBOUNCE_MS) as unknown as number;
  }, [customerQuery, customers]);

  /**
   * Real-time volume handler.
   * Many react-native-voice builds emit an object like { value: number } where
   * the numeric value scale varies by platform. We normalize it and animate bars.
   */
  function handleSpeechVolume(e: any) {
    try {
      let raw = 0;
      if (!e) raw = 0;
      else if (typeof e === 'number') raw = e;
      else if (typeof e.value === 'number') raw = e.value;
      else if (typeof e.value === 'string') raw = parseFloat(e.value) || 0;
      else if (typeof e.volume === 'number') raw = e.volume;

      // normalize raw to 0..1 in a forgiving way:
      // if values look like 0..1, keep them; else try to scale down large ints
      let norm = Math.abs(raw);
      if (norm > 1) norm = Math.min(1, norm / 100); // heuristic scaling
      // final clamp
      norm = Math.max(0, Math.min(1, norm));

      const minH = 6;
      const maxH = 54; // waveform max bar height

      // animate each bar to a height influenced by norm and a small per-bar offset
      barsAnim.forEach((val, i) => {
        const offset = 0.4 + (i / barsAnim.length) * 0.6; // 0.4..1.0 for variation
        const target = minH + (maxH - minH) * norm * offset;
        // short smooth animation so waveform follows peaks
        Animated.timing(val, {
          toValue: target,
          duration: 80,
          easing: Easing.linear,
          useNativeDriver: false,
        }).start();
      });
    } catch (err) {
      // ignore volume parsing errors
      // fallback: do nothing (idle animation still runs)
    }
  }

  // Start waveform when listening, stop when not
  useEffect(() => {
    if (isListening) startWave();
    else stopWave();
  }, [isListening]);

  async function loadAll() {
    try {
      setLoading(true);
      await Promise.all([fetchProducts(), fetchCustomers(), fetchPaymentTypes()]);
    } finally {
      setLoading(false);
    }
  }

  async function fetchProducts() {
    try {
      const r = await fetch(`http://${Baseurl}:${port}/api/common/product`);
      const data = await r.json();
      Productdetails.length = 0;
      data.forEach((it: any) => {
        if (it.ID && it.Product) Productdetails.push({ id: it.ID, name: it.Product, GSTper: it.Gst || 0 });
      });
      setProducts([...Productdetails]);
      setFilteredProducts([...Productdetails]);
    } catch (e) {
      console.error(e);
      Alert.alert('Error', 'Unable to load products');
    }
  }

  async function fetchCustomers() {
    try {
      const r = await fetch(`http://${Baseurl}:${port}/api/common/customer`);
      const data = await r.json();
      Customerdetails.length = 0;
      data.forEach((it: any) => {
        if (it.ID && it.Name && it.Type === 'S') Customerdetails.push({ id: it.ID, name: it.Name, GSTIN: it.GSTIN || '' });
      });
      setCustomers([...Customerdetails]);
      setFilteredCustomers([...Customerdetails]);
    } catch (e) {
      console.error(e);
      Alert.alert('Error', 'Unable to load customers');
    }
  }

  async function fetchPaymentTypes() {
    try {
      const res = await fetch(`http://${Baseurl}:${port}/api/common/referencevalue`);
      const data = await res.json();
      const payments = Array.isArray(data) ? data.filter((d: any) => d.Group === 'Payment Type') : [];
      payments.push({ Code: 'HALF_CASH_CREDIT', Name: 'Half Cash Half Credit' });
      setPaymentTypes(payments);
    } catch (e) {
      console.warn(e);
    }
  }

  async function fetchUnits(prodId: string | number) {
    if (!prodId) return;
    try {
      setProductUnits([]);
      const r = await fetch(`http://${Baseurl}:${port}/api/common/productunit?accid=1&prod_id=${prodId}`);
      const data = await r.json();
      if (Array.isArray(data)) {
        setProductUnits(data);
        const first = data[0];
        setForm((f: any) => ({
          ...f,
          selectedUnit: first?.UOM || '',
          rate: first?.SalRate?.toString() || '',
          selectedStock: first?.Stock || 0,
          selectedGodown: first?.GODOWN || '',
          GID: first?.GID?.toString() || '0',
        }));
      }
    } catch (e) {
      console.warn(e);
    }
  }

  function setFormField(key: string, value: any) {
    setForm((p: any) => ({ ...p, [key]: value }));
  }

  function selectProduct(item: any) {
    setFormField('selectedProduct', item.name);
    setFormField('prodid', item.id?.toString?.() || '0');
    setFormField('gstper', item.GSTper || 0);
    setProductQuery(item.name);
    setShowProductGrid(false);
    fetchUnits(item.id);
  }

  function selectCustomer(item: any) {
    setFormField('customerName', item.name);
    setFormField('cusid', item.id?.toString?.() || '0');
    setFormField('GSTIN', item.GSTIN || '');
    setCustomerQuery(item.name);
    setShowCustomerGrid(false);
  }

  function addEntry() {
    if (!form.selectedProduct || !form.quantity || !form.rate || !form.selectedUnit) {
      Alert.alert('Validation', 'Select product, unit, quantity and rate.');
      return;
    }
    const qty = Number(form.quantity);
    if (qty > (form.selectedStock || 0)) {
      Alert.alert('Validation', `Quantity cannot exceed stock (${form.selectedStock})`);
      return;
    }

    const gst = Number(form.gstper || 0);
    const base = Number(form.rate) * qty;
    const tax = (base * gst) / 100;
    const total = base + tax;

    const row = {
      id: Date.now().toString(),
      product: form.selectedProduct,
      qty,
      unit: form.selectedUnit,
      rate: Number(form.rate),
      gst,
      baseAmount: base,
      taxAmount: tax,
      total,
      size: form.size,
      quality: form.quality,
      godown: form.selectedGodown,
    };

    setEntries(prev => [row, ...prev]);
    // reset product item fields
    setFormField('selectedProduct', '');
    setFormField('selectedUnit', '');
    setFormField('quantity', '');
    setFormField('rate', '');
    setProductQuery('');
    setProductUnits([]);
  }

  function removeEntry(id: string) {
    setEntries(prev => prev.filter(e => e.id !== id));
  }

  function subtotal() {
    return entries.reduce((s, it) => s + (it.baseAmount || 0), 0);
  }
  function totalTax() {
    return entries.reduce((s, it) => s + (it.taxAmount || 0), 0);
  }
  function grandTotal() {
    const disc = Number(form.discount || 0);
    const labor = Number(form.laborCharge || 0);
    return subtotal() + totalTax() - disc + labor;
  }

  async function saveAll() {
    if (!form.customerName || entries.length === 0) {
      Alert.alert('Validation', 'Please select customer and add items.');
      return;
    }
    try {
      const payload = {
        customerId: form.cusid,
        customerName: form.customerName,
        items: entries.map((it: any) => ({
          productName: it.product,
          qty: it.qty,
          rate: it.rate,
          gst: it.gst,
          amount: it.total,
        })),
        subtotal: subtotal(),
        totalTax: totalTax(),
        grandTotal: grandTotal(),
      };
      const res = await fetch(`http://${Baseurl}:${port}/api/salesentry/insert`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.message || 'Save failed');
      }
      const result = await res.json();
      Alert.alert('Saved', result.message || 'Saved successfully');
      // reset
      setForm({
        customerName: '',
        customerPhone: '',
        paymentType: '',
        cashAmount: '',
        creditAmount: '',
        selectedProduct: '',
        prodid: '0',
        selectedUnit: '',
        selectedStock: 0,
        selectedGodown: '',
        GID: '0',
        gstper: 0,
        quantity: '',
        rate: '',
        size: '',
        quality: '',
        discount: '',
        laborCharge: '',
        transportNo: '',
        branchId: 1,
        godownId: 1,
        accid: 1,
      });
      setEntries([]);
      setCustomerQuery('');
      setProductQuery('');
    } catch (e: any) {
      console.error(e);
      Alert.alert('Error', e.message || 'Failed to save');
    }
  }

  async function generatePDF() {
    if (!form.customerName || entries.length === 0) {
      Alert.alert('Validation', 'Customer and items required for PDF');
      return;
    }
    try {
      const rows = entries
        .map(
          (it) =>
            `<tr><td>${it.product}</td><td>${it.qty}</td><td>₹${it.rate.toFixed(2)}</td><td>${it.gst}%</td><td>₹${it.total.toFixed(
              2,
            )}</td></tr>`,
        )
        .join('');
      const html = `
        <html><body>
        <h2>Invoice</h2>
        <div><strong>Customer:</strong> ${form.customerName}</div>
        <table style="width:100%;border-collapse:collapse" border="1">
          <thead><tr><th>Product</th><th>Qty</th><th>Rate</th><th>GST</th><th>Amount</th></tr></thead>
          <tbody>${rows}</tbody>
        </table>
        <h3>Total: ₹${grandTotal().toFixed(2)}</h3>
        </body></html>
      `;
      const { uri } = await Print.printToFileAsync({ html });
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, { mimeType: 'application/pdf' });
      } else {
        Alert.alert('Ready', 'PDF generated: ' + uri);
      }
    } catch (e) {
      console.error(e);
      Alert.alert('Error', 'PDF generation failed');
    }
  }

  // --- Voice handlers
  async function startVoice(target: 'product' | 'customer') {
    try {
      voiceTargetRef.current = target;

      // show modal first, then update status so Modal text is visible immediately
      setIsListening(true);
      // small delay ensures modal has mounted before we set the detailed status
      setTimeout(() => {
        setVoiceStatus('Listening... Speak now');
      }, 50);

      // start recognition (don't block UI with debugger/alert)
      await Voice.start(Platform.OS === 'ios' ? 'en-US' : 'en-IN');
    } catch (e) {
      console.warn(e);
      setIsListening(false);
      setVoiceStatus('');
      Alert.alert('Voice', 'Could not start voice. Use manual input.');
    }
  }

  // show partial/interim transcript while user speaks
  function handlePartialResults(e: any) {
    try {
      const parts: string[] = e?.value || [];
      const text = parts[0] || '';
      if (!text) return;
      if (voiceTargetRef.current === 'product') {
        setProductQuery(text);
      } else if (voiceTargetRef.current === 'customer') {
        setCustomerQuery(text);
      }
    } catch (err) {
      // ignore
    }
  }

  // Start live voice search (product or customer)
  async function startVoiceSearch(type: 'product' | 'customer') {
    try {
      // tell handlers which field to populate
      voiceTargetRef.current = type;

      // show modal immediately, then set readable status after mount
      setIsListening(true);
      setTimeout(() => setVoiceStatus('Listening... Speak now'), 50);

      // start native recognition; language may be adjusted
      await Voice.start(Platform.OS === 'ios' ? 'en-US' : 'en-IN');
    } catch (error) {
      console.warn('startVoiceSearch error', error);
      setIsListening(false);
      setVoiceStatus('');
      Alert.alert('Voice', 'Could not start voice search on this device');
    }
  }

  function handleSpeechStart() {
    setVoiceStatus('Listening... Speak now');
  }

  function handleSpeechEnd() {
    setIsListening(false);
    setVoiceStatus('');
  }

  function handleVoiceError(e: any) {
    console.warn('voice error', e);
    setIsListening(false);
    setVoiceStatus('');
    Alert.alert('Voice error', 'Recognition failed. Try again.');
  }

  function chooseBestMatch(list: any[], results: string[]) {
    // breakpoint when matching results — triggers when JS debugger is attached
    debugger;
    if (!results || results.length === 0) return null;
    
    // First try exact matches
    for (const result of results) {
      const exactMatch = list.find(item => 
        item.name && item.name.toLowerCase() === result.toLowerCase().trim()
      );
      if (exactMatch) return exactMatch;
    }
    
    // Then try partial matches
    for (const result of results) {
      const partialMatches = list.filter(item => 
        item.name && item.name.toLowerCase().includes(result.toLowerCase().trim())
      );
      if (partialMatches.length === 1) return partialMatches[0];
    }
    
    return null;
  }

  function handleVoiceResults(e: any) {
    const results = e.value || [];
    const target = voiceTargetRef.current;
    
    if (!target || results.length === 0) {
      setIsListening(false);
      return;
    }

    // set first result into the respective input so user sees final transcription
    const finalText = results[0] || '';
    if (target === 'product') setProductQuery(finalText);
    else setCustomerQuery(finalText);
    
    const bestMatch = chooseBestMatch(
      target === 'product' ? products : customers, 
      results
    );
    
    if (bestMatch) {
      if (target === 'product') {
        selectProduct(bestMatch);
      } else {
        selectCustomer(bestMatch);
      }
      setVoiceStatus('Match found!');
      setTimeout(() => {
        setIsListening(false);
        setVoiceStatus('');
      }, 1500);
    } else {
      setVoiceStatus('No match found. Try again.');
      setTimeout(() => {
        setIsListening(false);
        setVoiceStatus('');
      }, 2000);
    }
  }

  const productColumns = [
    { key: 'name', title: 'Product', flex: 3 },
    { key: 'id', title: 'ID', flex: 1, render: (r: any) => r.id },
    { key: 'GSTper', title: 'GST %', flex: 1, render: (r: any) => (r.GSTper ?? '-') },
  ];

  const customerColumns = [
    { key: 'name', title: 'Customer', flex: 3 },
    { key: 'id', title: 'ID', flex: 1, render: (r: any) => r.id },
    { key: 'GSTIN', title: 'GSTIN', flex: 2, render: (r: any) => (r.GSTIN ?? '-') },
  ];

  // Waveform control functions
  function startWave() {
    // stop any running animation first
    stopWave();

    // Idle loop: gentle pulsing when platform does not emit volume events.
    // If onSpeechVolumeChanged is available it will override these values frequently.
    const animations = barsAnim.map((val, i) => {
      return Animated.loop(
        Animated.sequence([
          Animated.timing(val, {
            toValue: 12 + (i % 2 === 0 ? 18 : 12),
            duration: 280 + i * 40,
            easing: Easing.ease,
            useNativeDriver: false,
          }),
          Animated.timing(val, {
            toValue: 6,
            duration: 320 + i * 40,
            easing: Easing.ease,
            useNativeDriver: false,
          }),
        ]),
      );
    });

    animController.current = Animated.stagger(60, animations);
    animController.current.start();
  }
 
  function stopWave() {
    // stop composite animation
    try {
      if (animController.current) {
        animController.current.stop();
        animController.current = null;
      }
    } catch (e) { /* ignore */ }

    // reset bar heights
    barsAnim.forEach((v) => {
      v.stopAnimation();
      v.setValue(6);
    });
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#6a11cb" />
          <Text style={{ marginTop: 12 }}>Loading...</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <LinearGradient colors={['#6a11cb', '#2575fc']} style={styles.topBanner}>
            <Text style={styles.bannerTitle}>Create Sale</Text>
            <Text style={styles.bannerSub}>Fast, modern invoice builder</Text>
          </LinearGradient>

          <View style={styles.rowWrap}>
            <View style={styles.card}>
              <Text style={styles.cardTitle}>Customer</Text>

              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Search</Text>
                  <View style={styles.inputRow}>
                    <TextInput
                      style={styles.input}
                      placeholder="Type or use voice..."
                      value={customerQuery}
                      onChangeText={(v) => {
                        setCustomerQuery(v);
                        setShowCustomerGrid(true);
                      }}
                      onFocus={() => setShowCustomerGrid(filteredCustomers.length > 0)}
                    />
                    <TouchableOpacity
                      style={[styles.voiceBtn, isListening && voiceTargetRef.current === 'customer' ? styles.voiceActive : null]}
                      onPress={() => startVoice('customer')}
                      disabled={isListening}
                    >
                      <Animated.View>
                        <Icon name={isListening && voiceTargetRef.current === 'customer' ? 'keyboard-voice' : 'mic'} size={18} color="#6a11cb" />
                      </Animated.View>
                    </TouchableOpacity>
                  </View>

                  {showCustomerGrid && (
                    <DataGrid
                      columns={customerColumns}
                      data={filteredCustomers}
                      onRowPress={(row) => selectCustomer({ id: row.id, name: row.name, GSTIN: row.GSTIN })}
                      style={{ marginTop: 8 }}
                    />
                  )}
                </View>

                <View style={{ width: 12 }} />

                <View style={{ width: 120 }}>
                  <Text style={styles.label}>Phone</Text>
                  <TextInput style={styles.input} value={form.customerPhone} onChangeText={(v) => setFormField('customerPhone', v)} keyboardType="phone-pad" />
                </View>
              </View>

              <Text style={[styles.label, { marginTop: 12 }]}>Payment</Text>
              <View style={styles.pickerWrap}>
                <Picker selectedValue={form.paymentType} onValueChange={(v) => setFormField('paymentType', v)}>
                  <Picker.Item label="Select payment" value="" />
                  {paymentTypes.map((p: any) => <Picker.Item key={p.Code || p.Name} label={p.Name} value={p.Code} />)}
                </Picker>
              </View>

              {form.paymentType === 'HALF_CASH_CREDIT' && (
                <View style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>Cash</Text>
                    <TextInput style={styles.input} keyboardType="decimal-pad" value={form.cashAmount} onChangeText={(v) => setFormField('cashAmount', v)} />
                  </View>
                  <View style={{ width: 12 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.label}>Credit</Text>
                    <TextInput style={styles.input} keyboardType="decimal-pad" value={form.creditAmount} onChangeText={(v) => setFormField('creditAmount', v)} />
                  </View>
                </View>
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Add Product</Text>

              <Text style={styles.label}>Product</Text>
              <View style={styles.inputRow}>
                <TextInput
                  style={[styles.input, { flex: 1 }]}
                  value={productQuery}
                  onChangeText={(v) => {
                    setProductQuery(v);
                    setShowProductGrid(true);
                  }}
                  onFocus={() => setShowProductGrid(filteredProducts.length > 0)}
                  placeholder="Type or speak product name"
                />
                <TouchableOpacity
                  style={[styles.voiceBtn, isListening && voiceTargetRef.current === 'product' ? styles.voiceActive : null]}
                  onPress={() => startVoice('product')}
                  disabled={isListening}
                >
                  <Animated.View>
                    <Icon name={isListening && voiceTargetRef.current === 'product' ? 'keyboard-voice' : 'mic'} size={18} color="#6a11cb" />
                  </Animated.View>
                </TouchableOpacity>
              </View>

              {showProductGrid && (
                <DataGrid
                  columns={productColumns}
                  data={filteredProducts}
                  onRowPress={(row) => selectProduct({ id: row.id, name: row.name, GSTper: row.GSTper })}
                  style={{ marginTop: 8 }}
                />
              )}

              {productUnits.length > 0 && (
                <>
                  <Text style={[styles.label, { marginTop: 10 }]}>Unit</Text>
                  <View style={styles.pickerWrap}>
                    <Picker selectedValue={form.selectedUnit} onValueChange={(v) => {
                      setFormField('selectedUnit', v);
                      const u = productUnits.find((x) => x.UOM === v);
                      if (u) {
                        setFormField('rate', u.SalRate?.toString?.() || '');
                        setFormField('selectedStock', u.Stock || 0);
                        setFormField('selectedGodown', u.GODOWN || '');
                        setFormField('GID', u.GID?.toString?.() || '0');
                      }
                    }}>
                      {productUnits.map((u: any) => <Picker.Item key={u.UOM} label={`${u.UOM} (₹${u.SalRate})`} value={u.UOM} />)}
                    </Picker>
                  </View>

                  <View style={styles.row}>
                    <Text style={styles.stock}>Stock: {form.selectedStock}</Text>
                    <Text style={styles.stock}>Godown: {form.selectedGodown || '-'}</Text>
                  </View>
                </>
              )}

              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Qty</Text>
                  <TextInput style={styles.input} keyboardType="numeric" value={form.quantity} onChangeText={(v) => setFormField('quantity', v)} />
                </View>
                <View style={{ width: 12 }} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Rate</Text>
                  <TextInput style={styles.input} keyboardType="decimal-pad" value={form.rate} onChangeText={(v) => setFormField('rate', v)} />
                </View>
              </View>

              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Size</Text>
                  <TextInput style={styles.input} value={form.size} onChangeText={(v) => setFormField('size', v)} />
                </View>
                <View style={{ width: 12 }} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.label}>Quality</Text>
                  <TextInput style={styles.input} value={form.quality} onChangeText={(v) => setFormField('quality', v)} />
                </View>
              </View>

              <View style={{ flexDirection: 'row', marginTop: 12 }}>
                <TouchableOpacity style={styles.addBtn} onPress={addEntry}>
                  <Icon name="add-shopping-cart" size={18} color="#fff" />
                  <Text style={styles.addBtnText}>Add</Text>
                </TouchableOpacity>

                <TouchableOpacity style={styles.secondaryBtn} onPress={() => {
                  setFormField('selectedProduct', ''); setProductQuery(''); setFormField('quantity', ''); setFormField('rate', '');
                }}>
                  <Text style={styles.secondaryText}>Clear</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>Items</Text>
              <Text style={styles.count}>{entries.length} items</Text>
            </View>

            {entries.length === 0 ? (
              <View style={styles.empty}>
                <Text style={{ color: '#666' }}>No items yet — add products to build invoice</Text>
              </View>
            ) : (
              <FlatList
                data={entries}
                keyExtractor={(i) => i.id}
                renderItem={({ item }) => (
                  <View style={styles.line}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.lineTitle}>{item.product} • {item.unit}</Text>
                      <Text style={styles.lineSub}>Qty {item.qty} × ₹{item.rate.toFixed(2)}</Text>
                    </View>
                    <View style={{ alignItems: 'flex-end' }}>
                      <Text style={styles.lineTotal}>₹{item.total.toFixed(2)}</Text>
                      <TouchableOpacity onPress={() => removeEntry(item.id)}>
                        <Icon name="delete" color="#ff5252" size={20} />
                      </TouchableOpacity>
                    </View>
                  </View>
                )}
              />
            )}

            <View style={styles.summary}>
              <View style={styles.summaryRow}><Text>Subtotal</Text><Text>₹{subtotal().toFixed(2)}</Text></View>
              <View style={styles.summaryRow}><Text>Tax</Text><Text>₹{totalTax().toFixed(2)}</Text></View>
              <View style={styles.summaryRow}>
                <Text>Discount</Text>
                <TextInput style={[styles.input, styles.small]} keyboardType="decimal-pad" value={form.discount} onChangeText={(v) => setFormField('discount', v)} />
              </View>
              <View style={styles.summaryRow}>
                <Text>Labor</Text>
                <TextInput style={[styles.input, styles.small]} keyboardType="decimal-pad" value={form.laborCharge} onChangeText={(v) => setFormField('laborCharge', v)} />
              </View>
              <View style={[styles.summaryRow, { marginTop: 8 }]}><Text style={{ fontWeight: '700' }}>Grand Total</Text><Text style={{ fontWeight: '700' }}>₹{grandTotal().toFixed(2)}</Text></View>
            </View>
          </View>

          <View style={{ flexDirection: 'row', gap: 12 }}>
            <TouchableOpacity style={[styles.action, { backgroundColor: '#28a745' }]} onPress={saveAll}>
              <Icon name="save" size={18} color="#fff" />
              <Text style={styles.actionText}>Save</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.action, { backgroundColor: '#ff7043' }]} onPress={generatePDF}>
              <Icon name="picture-as-pdf" size={18} color="#fff" />
              <Text style={styles.actionText}>PDF</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.action, { backgroundColor: '#6a11cb' }]} onPress={() => { setEntries([]); }}>
              <Icon name="clear" size={18} color="#fff" />
              <Text style={styles.actionText}>Clear</Text>
            </TouchableOpacity>
          </View>

          <View style={{ height: 40 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Improved voice listening indicator with waveform */}
      <Modal visible={isListening} transparent animationType="fade">
        <View style={styles.voiceModal}>
          <View style={styles.voiceCard}>
            <View style={styles.waveRow}>
              {barsAnim.map((val, idx) => (
                <Animated.View
                  key={idx}
                  style={[
                    styles.waveBar,
                    {
                      height: val, // direct animated height
                      backgroundColor: idx % 2 === 0 ? '#6a11cb' : '#2575fc',
                    }
                  ]}
                />
              ))}
            </View>

            <Text style={{ marginTop: 12, fontWeight: '600' }}>{voiceStatus || 'Listening...'}</Text>
            <TouchableOpacity style={styles.voiceStop} onPress={() => { Voice.stop(); setIsListening(false); setVoiceStatus(''); }}>
              <Text style={{ color: '#fff' }}>Stop</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f6f8fb' },
  scroll: { padding: 16, paddingBottom: 32 },
  topBanner: { borderRadius: 12, padding: 18, marginBottom: 12 },
  bannerTitle: { color: '#fff', fontSize: 20, fontWeight: '700' },
  bannerSub: { color: '#fff', marginTop: 6 },

  rowWrap: { flexDirection: 'column', gap: 12 },
  card: { 
    backgroundColor: '#fff', 
    borderRadius: 12, 
    padding: 16, 
    marginBottom: 12, 
    shadowColor: '#000', 
    shadowOpacity: 0.05, 
    shadowOffset: { width: 0, height: 4 }, 
    shadowRadius: 8,
    elevation: 3 
  },
  cardTitle: { fontSize: 16, fontWeight: '700', marginBottom: 12, color: '#2d3748' },
  label: { fontSize: 13, color: '#4a5568', marginBottom: 6, fontWeight: '500' },

  input: { 
    borderWidth: 1, 
    borderColor: '#e2e8f0', 
    borderRadius: 10, 
    padding: 12, 
    backgroundColor: '#fafcff',
    fontSize: 14
  },
  inputRow: { flexDirection: 'row', alignItems: 'center' },
  voiceBtn: { 
    padding: 12, 
    marginLeft: 8, 
    borderRadius: 10, 
    borderWidth: 1, 
    borderColor: '#e6e9ef', 
    backgroundColor: '#fff' 
  },
  voiceActive: { borderColor: '#26a69a', backgroundColor: '#eafaf4' },
  pickerWrap: { 
    borderWidth: 1, 
    borderColor: '#e2e8f0', 
    borderRadius: 10, 
    overflow: 'hidden', 
    backgroundColor: '#fff' 
  },

  gridContainer: { 
    borderRadius: 8, 
    overflow: 'hidden', 
    borderWidth: 1, 
    borderColor: '#e9eefb', 
    backgroundColor: '#fff',
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 2
  },
  gridRow: { 
    flexDirection: 'row', 
    paddingVertical: 10, 
    paddingHorizontal: 10, 
    borderBottomWidth: 1, 
    borderBottomColor: '#f2f6ff', 
    alignItems: 'center' 
  },
  gridHeader: { backgroundColor: '#f5f7ff' },
  gridCell: { paddingHorizontal: 6, justifyContent: 'center' },
  gridHeaderText: { fontWeight: '700', color: '#334155', fontSize: 12 },
  gridCellText: { color: '#111', fontSize: 12 },

  stock: { color: '#4a5568', marginTop: 8, fontSize: 12 },

  addBtn: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    backgroundColor: '#1976d2', 
    padding: 12, 
    borderRadius: 10,
    flex: 1
  },
  addBtnText: { color: '#fff', marginLeft: 8, fontWeight: '700' },
  secondaryBtn: { 
    marginLeft: 12, 
    padding: 12, 
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    flex: 1
  },
  secondaryText: { color: '#6a11cb', fontWeight: '700' },

  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  count: { color: '#6b7280', fontSize: 12 },

  empty: { padding: 24, alignItems: 'center' },

  line: { 
    flexDirection: 'row', 
    paddingVertical: 12, 
    borderBottomWidth: 1, 
    borderBottomColor: '#f2f6ff' 
  },
  lineTitle: { fontWeight: '700', color: '#2d3748' },
  lineSub: { color: '#718096', marginTop: 4, fontSize: 12 },
  lineTotal: { fontWeight: '800', color: '#2d3748' },

  summary: { 
    marginTop: 12, 
    backgroundColor: '#f7fbff', 
    padding: 16, 
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e9eefb'
  },
  summaryRow: { 
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center', 
    marginBottom: 8 
  },
  small: { width: 100, textAlign: 'right', padding: 8 },

  action: { 
    flex: 1, 
    padding: 12, 
    borderRadius: 10, 
    marginTop: 8, 
    marginRight: 8, 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.1,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
    elevation: 2
  },
  actionText: { color: '#fff', marginLeft: 8, fontWeight: '700' },

  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  voiceModal: { 
    flex: 1, 
    backgroundColor: 'rgba(0,0,0,0.45)', 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  voiceCard: { 
    width: 260, 
    backgroundColor: '#fff', 
    padding: 20, 
    borderRadius: 12, 
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 6
  },
  voiceStop: { 
    marginTop: 12, 
    backgroundColor: '#ff5252', 
    paddingVertical: 8, 
    paddingHorizontal: 20, 
    borderRadius: 8 
  },

  // waveform styles
  waveRow: { flexDirection: 'row', alignItems: 'flex-end', height: 60, marginBottom: 8 },
  waveBar: { width: 8, marginHorizontal: 4, borderRadius: 4 },

  row: { flexDirection: 'row', alignItems: 'center' }
});