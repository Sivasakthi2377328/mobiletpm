import React, { useState, useEffect } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet,
  Platform, Alert, FlatList, KeyboardAvoidingView, Linking, ActivityIndicator
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as Speech from 'expo-speech';
import { Productdetails, Baseurl, port, Customerdetails } from '../../commonData';

const SalesEntryScreen = () => {
  // Form states
  const [formData, setFormData] = useState({
    customerName: '',
    customerPhone: '',
    selectedProduct: '',
    selectedUnit: '',
    selectedGodown: '',
    selectedStock: 0,
    quantity: '',
    rate: '',
    discount: '',
    laborCharge: '',
    transportNo: '',
    taxType: 'exc-tax',
    taxRate: '18',
    gstper: 0,
    paymentType: '',
    cashAmount: '',
    creditAmount: '',
    prodid: '0',
    cusid: '0',
    GID: '0',
    GSTIN: '',
    size: '',
    quality: '',
    branchId: 1,
    godownId: 1,
    route: '',
    weight: 0,
    dispatchId: 0,
    pcQty: 0,
    counter: 0,
    pcName: '',
    supType: '',
    accounts: 0,
    accid: 1
  });

  const [entries, setEntries] = useState([]);
  const [productList, setProductList] = useState([]);
  const [customerList, setCustomerList] = useState([]);
  const [productUnits, setProductUnits] = useState([]);
  const [paymentTypes, setPaymentTypes] = useState([]);
  const [productSearch, setProductSearch] = useState('');
  const [customerSearch, setCustomerSearch] = useState('');
  const [filteredProducts, setFilteredProducts] = useState([]);
  const [filteredCustomers, setFilteredCustomers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingUnits, setIsLoadingUnits] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isListeningCustomer, setIsListeningCustomer] = useState(false);
  const [isListeningProduct, setIsListeningProduct] = useState(false);

  const viewRef = React.useRef();

  useEffect(() => {
    const loadData = async () => {
      await fetchProducts();
      await fetchCustomer();
      await fetchPaymentTypes();
      setIsLoading(false);
    };
    loadData();
  }, []);

  // Filter Products
  useEffect(() => {
    if (productList && productSearch !== undefined) {
      const filtered = productList.filter(item =>
        item.name?.toLowerCase().includes(productSearch.toLowerCase())
      );
      setFilteredProducts(filtered);
    }
  }, [productSearch, productList]);

  // Filter Customers
  useEffect(() => {
    if (customerList && customerSearch !== undefined) {
      const filtered = customerList.filter(item =>
        item.name?.toLowerCase().includes(customerSearch.toLowerCase())
      );
      setFilteredCustomers(filtered);
    }
  }, [customerSearch, customerList]);

  const handleInputChange = (name, value) => {
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  // Voice search functions
  const startVoiceSearch = async (type) => {
    try {
      if (type === 'customer') {
        setIsListeningCustomer(true);
        Speech.speak('Please say the customer name', {
          language: 'en',
          onDone: () => {
            // In a real app, you would use expo-speech's recognition API here
            // For demo purposes, we'll simulate voice input after a delay
            setTimeout(() => {
              const demoCustomer = customerList.length > 0 ? customerList[0].name : 'Demo Customer';
              setCustomerSearch(demoCustomer);
              handleInputChange('customerName', demoCustomer);
              setIsListeningCustomer(false);
              Speech.speak(`Searching for ${demoCustomer}`, { language: 'en' });
            }, 2000);
          }
        });
      } else if (type === 'product') {
        setIsListeningProduct(true);
        Speech.speak('Please say the product name', {
          language: 'en',
          onDone: () => {
            // Simulate voice input for demo
            setTimeout(() => {
              const demoProduct = productList.length > 0 ? productList[0].name : 'Demo Product';
              setProductSearch(demoProduct);
              handleProductChange(demoProduct);
              setIsListeningProduct(false);
              Speech.speak(`Searching for ${demoProduct}`, { language: 'en' });
            }, 2000);
          }
        });
      }
    } catch (error) {
      console.error('Error with voice search:', error);
      Alert.alert("Error", "Voice search is not available on this device");
      if (type === 'customer') {
        setIsListeningCustomer(false);
      } else {
        setIsListeningProduct(false);
      }
    }
  };

  const stopVoiceSearch = (type) => {
    Speech.stop();
    if (type === 'customer') {
      setIsListeningCustomer(false);
    } else {
      setIsListeningProduct(false);
    }
  };

  // Rest of the existing functions remain the same...
  const calculateBaseRate = (inclusiveRate, gstPercentage) => {
    return inclusiveRate / (1 + (gstPercentage / 100));
  };

  const fetchPaymentTypes = async () => {
    try {
      const response = await fetch(`http://${Baseurl}:${port}/api/common/referencevalue`);
      if (!response.ok) throw new Error('Failed to fetch payment types');
      
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error('Invalid payment type data format');
      
      const paymentTypes = data.filter(item => item.Group === 'Payment Type');
      // Add our custom half cash half credit option
      paymentTypes.push({ 
        Code: 'HALF_CASH_CREDIT', 
        Name: 'Half Cash Half Credit',
        Group: 'Custom Payment Type'
      });
      setPaymentTypes(paymentTypes);
      
    } catch (error) {
      console.error('Error fetching payment types:', error);
      Alert.alert("Error", "Failed to load payment types. Please try again.");
    }
  };

  const fetchProducts = async () => {
    try {
      const response = await fetch(`http://${Baseurl}:${port}/api/common/product`);
      if (!response.ok) throw new Error('Failed to fetch products');
      
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error('Invalid product data format');
      
      Productdetails.length = 0;
      data.forEach(item => {
        if (item.ID && item.Product) {
          Productdetails.push({ 
            id: item.ID, 
            name: item.Product,
            GSTper: item.Gst || 0 
          });
        }
      });
      
      setProductList([...Productdetails]);
      setFilteredProducts([...Productdetails]);
    } catch (error) {
      console.error('Error fetching products:', error);
      Alert.alert("Error", "Failed to load products. Please try again.");
    }
  };

  const fetchCustomer = async () => {
    try {
      const response = await fetch(`http://${Baseurl}:${port}/api/common/customer`);
      if (!response.ok) throw new Error('Failed to fetch customers');
      
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error('Invalid customer data format');
      
      Customerdetails.length = 0;
      data.forEach(item => {
        if (item.ID && item.Name && item.Type === 'S') {
          Customerdetails.push({ 
            id: item.ID, 
            name: item.Name,
            GSTIN: item.GSTIN || '',
            Type: item.Type
          });
        }
      });
      
      setCustomerList([...Customerdetails]);
      setFilteredCustomers([...Customerdetails]);
    } catch (error) {
      console.error('Error fetching customers:', error);
      Alert.alert("Error", "Failed to load customers. Please try again.");
    }
  };

  const fetchProductUnits = async (prodId) => {
    if (!prodId) return;
    
    try {
      setIsLoadingUnits(true);
      const response = await fetch(
        `http://${Baseurl}:${port}/api/common/productunit?accid=1&prod_id=${prodId}`
      );
      
      if (!response.ok) throw new Error('Failed to fetch product units');
      
      const data = await response.json();
      if (!Array.isArray(data)) throw new Error('Invalid unit data format');
      
      setProductUnits(data);
      if (data.length > 0) {
        const firstUnit = data[0];
        handleInputChange('selectedUnit', firstUnit.UOM);
        if (formData.taxType === 'inc-tax') {
          handleInputChange('rate', firstUnit.SalRate.toString());
        } else {
          handleInputChange('rate', firstUnit.SalRate.toString());
        }
        handleInputChange('selectedStock', firstUnit.Stock || 0);
        handleInputChange('selectedGodown', firstUnit.GODOWN || '');
        handleInputChange('GID', firstUnit.GID || '0');
        handleInputChange('godownId', firstUnit.GID || 1);
      }
    } catch (error) {
      console.error('Error fetching product units:', error);
      Alert.alert("Error", "Failed to load product units. Please try again.");
    } finally {
      setIsLoadingUnits(false);
    }
  };

  const handleProductChange = (productName) => {
    handleInputChange('selectedProduct', productName);
    setProductSearch('');
    
    const selected = productList.find(p => p.name === productName);
    if (selected) {
      handleInputChange('prodid', selected.id);
      handleInputChange('gstper', selected.GSTper || 0);
      fetchProductUnits(selected.id);
    } else {
      setProductUnits([]);
      handleInputChange('selectedUnit', '');
      handleInputChange('rate', '');
      handleInputChange('selectedStock', 0);
      handleInputChange('selectedGodown', '');
      handleInputChange('GID', '0');
      handleInputChange('godownId', 1);
      handleInputChange('gstper', 0);
    }
  };

  const handleUnitChange = (unit) => {
    handleInputChange('selectedUnit', unit);
    const selectedUnitData = productUnits.find(u => u.UOM === unit);
    if (selectedUnitData) {
      if (formData.taxType === 'inc-tax') {
        handleInputChange('rate', selectedUnitData.SalRate.toString());
      } else {
        handleInputChange('rate', selectedUnitData.SalRate.toString());
      }
      handleInputChange('selectedStock', selectedUnitData.Stock || 0);
      handleInputChange('selectedGodown', selectedUnitData.GODOWN || '');
      handleInputChange('GID', selectedUnitData.GID || '0');
      handleInputChange('godownId', selectedUnitData.GID || 1);
    }
  };

  const handleTaxTypeChange = (type) => {
    handleInputChange('taxType', type);
    if (formData.selectedUnit) {
      const selectedUnitData = productUnits.find(u => u.UOM === formData.selectedUnit);
      if (selectedUnitData) {
        if (type === 'inc-tax') {
          handleInputChange('rate', selectedUnitData.SalRate.toString());
        } else {
          handleInputChange('rate', selectedUnitData.SalRate.toString());
        }
      }
    }
  };

  const addEntry = () => {
    if (!formData.selectedProduct || !formData.quantity || !formData.rate || !formData.selectedUnit) {
      Alert.alert("Validation", "Please select product, unit, quantity and rate.");
      return;
    }
    
    if (Number(formData.quantity) > formData.selectedStock) {
      Alert.alert("Validation", `Quantity cannot exceed available stock (${formData.selectedStock})`);
      return;
    }
    
    const quantity = Number(formData.quantity);
    const gstPercentage = Number(formData.gstper);
    let baseAmount, taxAmount, rate;
    
    if (formData.taxType === 'inc-tax') {
      const inclusiveRate = Number(formData.rate);
      const baseRate = calculateBaseRate(inclusiveRate, gstPercentage);
      rate = inclusiveRate;
      formData.rate = rate.toString();
      baseAmount = quantity * baseRate;
      taxAmount = quantity * (inclusiveRate - baseRate);
    } else {
      const baseRate = Number(formData.rate);
      rate = baseRate;
      baseAmount = quantity * baseRate;
      taxAmount = baseAmount * (gstPercentage / 100);
    }
    
    const newEntry = {
      id: Date.now().toString(),
      product: formData.selectedProduct,
      unit: formData.selectedUnit,
      qty: quantity,
      rate: rate,
      taxType: formData.taxType,
      taxRate: gstPercentage,
      baseAmount,
      taxAmount,
      total: baseAmount + taxAmount,
      godown: formData.selectedGodown,
      godownId: formData.GID,
      stock: formData.selectedStock,
      size: formData.size,
      quality: formData.quality,
      mrp: formData.rate,
      gstper: gstPercentage
    };
    
    setEntries([...entries, newEntry]);
    resetItemForm();
  };

  const resetItemForm = () => {
    handleInputChange('selectedProduct', '');
    handleInputChange('selectedUnit', '');
    handleInputChange('quantity', '');
    handleInputChange('rate', '');
    handleInputChange('size', '');
    handleInputChange('quality', '');
    setProductSearch('');
    setProductUnits([]);
    handleInputChange('selectedStock', 0);
    handleInputChange('selectedGodown', '');
    handleInputChange('GID', '0');
  };

  const removeEntry = (id) => {
    setEntries(entries.filter(entry => entry.id !== id));
  };

  const calculateSubtotal = () => {
    return entries.reduce((sum, item) => sum + item.baseAmount, 0);
  };

  const calculateTotalTax = () => {
    return entries.reduce((sum, item) => sum + item.taxAmount, 0);
  };

  const calculateTotalDiscount = () => {
    return formData.discount ? Number(formData.discount) : 0;
  };

  const calculateTotalLabor = () => {
    return formData.laborCharge ? Number(formData.laborCharge) : 0;
  };

  const calculateGrandTotal = () => {
    const subtotal = calculateSubtotal();
    const totalTax = calculateTotalTax();
    const totalDiscount = calculateTotalDiscount();
    const totalLabor = calculateTotalLabor();
    return subtotal + totalTax - totalDiscount + totalLabor;
  };

  const saveAll = async () => {
    if (!formData.customerName || entries.length === 0) {
      Alert.alert("Validation", "Please enter customer name and add at least one item.");
      return;
    }
    
    // Validate half cash/credit amounts if selected
    if (formData.paymentType === 'HALF_CASH_CREDIT') {
      const cash = parseFloat(formData.cashAmount) || 0;
      const credit = parseFloat(formData.creditAmount) || 0;
      const grandTotal = calculateGrandTotal();
      
      if (Math.abs((cash + credit) - grandTotal) > 0.01) { // Allow for small rounding differences
        Alert.alert("Validation", `Cash (${cash}) + Credit (${credit}) must equal Grand Total (${grandTotal.toFixed(2)})`);
        return;
      }
    }
    
    const data = {
      customerId: formData.cusid,
      customerName: formData.customerName,
      customerPhone: formData.customerPhone,
      paymentType: formData.paymentType,
      cashAmount: formData.paymentType === 'HALF_CASH_CREDIT' ? parseFloat(formData.cashAmount) : 0,
      creditAmount: formData.paymentType === 'HALF_CASH_CREDIT' ? parseFloat(formData.creditAmount) : 0,
      items: entries.map(entry => ({
        productId: formData.prodid,
        productName: entry.product,
        unit: entry.unit,
        quantity: entry.qty,
        rate: entry.rate,
        taxType: entry.taxType,
        taxRate: entry.taxRate,
        amount: entry.total,
        godown: entry.godown,
        godownId: entry.godownId,
        size: entry.size,
        quality: entry.quality,
        mrp: entry.mrp,
        Gstper: entry.gstper
      })),
      discount: calculateTotalDiscount(),
      laborCharge: calculateTotalLabor(),
      transportNo: formData.transportNo,
      subtotal: calculateSubtotal(),
      totalTax: calculateTotalTax(),
      grandTotal: calculateGrandTotal(),
      accid: formData.accid,
      branchId: formData.branchId,
      godownId: formData.godownId,
      route: formData.route,
      taxType: formData.taxType === 'inc-tax' ? 'Incl.Tax' : 'Excl.Tax',
      weight: formData.weight,
      dispatchId: formData.dispatchId,
      pcQty: formData.pcQty,
      counter: formData.counter,
      pcName: formData.pcName,
      supType: formData.supType,
      accounts: formData.accounts
    };
    
    try {
      setIsSubmitting(true);
      const response = await fetch(`http://${Baseurl}:${port}/api/salesentry/insert`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(data),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to save sales entry');
      }

      const result = await response.json();
      Alert.alert("Success", result.message);
      resetForm();
    } catch (error) {
      console.error('Error saving sales entry:', error);
      Alert.alert("Error", error.message || "Failed to save sales entry");
    } finally {
      setIsSubmitting(false);
    }
  };

  const resetForm = () => {
    setFormData({
      customerName: '',
      customerPhone: '',
      selectedProduct: '',
      selectedUnit: '',
      selectedGodown: '',
      selectedStock: 0,
      quantity: '',
      rate: '',
      discount: '',
      laborCharge: '',
      transportNo: '',
      taxType: 'exc-tax',
      taxRate: '18',
      gstper: 0,
      paymentType: '',
      cashAmount: '',
      creditAmount: '',
      prodid: '0',
      cusid: '0',
      GID: '0',
      GSTIN: '',
      size: '',
      quality: '',
      branchId: 1,
      godownId: 1,
      route: '',
      weight: 0,
      dispatchId: 0,
      pcQty: 0,
      counter: 0,
      pcName: '',
      supType: '',
      accounts: 0,
      accid: 1
    });
    setCustomerSearch('');
    setProductSearch('');
    setProductUnits([]);
    setEntries([]);
  };

  const generatePDF = async () => {
    if (!formData.customerName || entries.length === 0) {
      Alert.alert("Validation", "Please enter customer details and add items before generating PDF.");
      return;
    }

    try {
      const itemsHtml = entries.map(item => `
        <tr>
          <td>${item.product} (${item.unit})</td>
          <td>${item.qty}</td>
          <td>₹${item.rate.toFixed(2)}</td>
          <td>${item.taxType === 'inc-tax' ? 'Incl.' : 'Excl.'} ${item.taxRate}% GST</td>
          <td>₹${item.total.toFixed(2)}</td>
          <td>${item.godown}</td>
        </tr>
      `).join('');

      const selectedPaymentType = paymentTypes.find(pt => pt.Code === formData.paymentType)?.Name || 'Not specified';
      
      // Add payment split details if half cash/credit
      let paymentDetails = '';
      if (formData.paymentType === 'HALF_CASH_CREDIT') {
        paymentDetails = `
          <div style="margin-top: 10px;">
            <strong>Payment Split:</strong><br>
            Cash: ₹${parseFloat(formData.cashAmount).toFixed(2)}<br>
            Credit: ₹${parseFloat(formData.creditAmount).toFixed(2)}
          </div>
        `;
      }

      const html = `
        <html>
          <head>
            <style>
              body { font-family: Arial; margin: 20px; }
              h1 { color: #6a11cb; text-align: center; }
              .header { margin-bottom: 20px; }
              .info { margin-bottom: 15px; }
              table { width: 100%; border-collapse: collapse; margin-top: 20px; }
              th { background-color: #6a11cb; color: white; padding: 10px; text-align: left; }
              td { padding: 8px; border-bottom: 1px solid #ddd; }
              .total-row { font-weight: bold; }
              .footer { margin-top: 30px; text-align: right; }
            </style>
          </head>
          <body>
            <h1>Sales Invoice</h1>
            <div class="header">
              <div class="info">
                <strong>Date:</strong> ${new Date().toLocaleDateString()}<br>
                <strong>Invoice No:</strong> ${Math.floor(1000 + Math.random() * 9000)}
              </div>
              <div class="info">
                <strong>Customer Name:</strong> ${formData.customerName}<br>
                <strong>Phone:</strong> ${formData.customerPhone || 'N/A'}<br>
                <strong>Payment Type:</strong> ${selectedPaymentType}<br>
                <strong>Transport No:</strong> ${formData.transportNo || 'N/A'}
                ${paymentDetails}
              </div>
            </div>
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Qty</th>
                  <th>Rate</th>
                  <th>Tax</th>
                  <th>Amount</th>
                  <th>Godown</th>
                </tr>
              </thead>
              <tbody>${itemsHtml}</tbody>
            </table>
            <div class="footer">
              <p><strong>Subtotal:</strong> ₹${calculateSubtotal().toFixed(2)}</p>
              ${calculateTotalTax() > 0 ? `<p><strong>Tax:</strong> ₹${calculateTotalTax().toFixed(2)}</p>` : ''}
              ${calculateTotalDiscount() > 0 ? `<p><strong>Discount:</strong> -₹${calculateTotalDiscount().toFixed(2)}</p>` : ''}
              ${calculateTotalLabor() > 0 ? `<p><strong>Labor Charge:</strong> ₹${calculateTotalLabor().toFixed(2)}</p>` : ''}
              <p><strong>Grand Total:</strong> ₹${calculateGrandTotal().toFixed(2)}</p>
            </div>
            <div style="margin-top: 40px; text-align: center; font-style: italic;">
              Thank you for your business!
            </div>
          </body>
        </html>
      `;

      const { uri } = await Print.printToFileAsync({ html });
      
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(uri, {
          mimeType: 'application/pdf',
          dialogTitle: 'Share Sales Invoice',
          UTI: 'com.adobe.pdf'
        });
      } else {
        Alert.alert("Success", "PDF generated successfully!");
        Linking.openURL(uri);
      }
    } catch (error) {
      console.error('Error generating PDF:', error);
      Alert.alert("Error", "Failed to generate PDF");
    }
  };

  const renderItem = ({ item }) => (
    <View style={styles.itemContainer}>
      <View style={styles.itemDetails}>
        <Text style={styles.itemProduct}>{item.product} ({item.unit})</Text>
        <Text style={styles.itemText}>Qty: {item.qty} × ₹{item.rate.toFixed(2)}</Text>
        <Text style={styles.itemText}>Godown: {item.godown} (ID: {item.godownId})</Text>
        {item.size && <Text style={styles.itemText}>Size: {item.size}</Text>}
        {item.quality && <Text style={styles.itemText}>Quality: {item.quality}</Text>}
        <Text style={styles.taxText}>
          {item.taxType === 'inc-tax' ? 'Incl.' : 'Excl.'} {item.taxRate}% GST (₹{item.taxAmount.toFixed(2)})
        </Text>
      </View>
      <View style={styles.itemTotal}>
        <Text style={styles.itemTotalText}>₹{item.total.toFixed(2)}</Text>
        <TouchableOpacity onPress={() => removeEntry(item.id)}>
          <Icon name="delete" size={20} color="#ff4444" />
        </TouchableOpacity>
      </View>
    </View>
  );

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#6a11cb" />
        <Text style={styles.loadingText}>Loading data...</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scrollContainer} ref={viewRef}>
        <LinearGradient
          colors={['#6a11cb', '#2575fc']}
          style={styles.header}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
        >
          <Text style={styles.title}>New Sales Entry</Text>
        </LinearGradient>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Customer Information</Text>
          <Text style={styles.label}>Customer Name *</Text>
          <View style={styles.searchContainer}>
            <TextInput
              style={styles.searchInput}
              value={customerSearch}
              onChangeText={setCustomerSearch}
              placeholder="Search customer..."
              placeholderTextColor="#999"
            />
            <TouchableOpacity 
              style={[styles.voiceButton, isListeningCustomer && styles.listeningButton]}
              onPress={() => isListeningCustomer ? stopVoiceSearch('customer') : startVoiceSearch('customer')}
            >
              <Icon 
                name={isListeningCustomer ? "mic-off" : "mic"} 
                size={20} 
                color={isListeningCustomer ? "#fff" : "#6a11cb"} 
              />
            </TouchableOpacity>
          </View>
          <View style={styles.pickerContainer}>
            <Picker
              selectedValue={formData.customerName}
              onValueChange={(value) => {
                handleInputChange('customerName', value);
                const selected = customerList.find(c => c.name === value);
                if (selected) {
                  handleInputChange('cusid', selected.id);
                  handleInputChange('GSTIN', selected.GSTIN || '');
                  handleInputChange('supType', selected.GSTIN && selected.GSTIN.length > 0 ? 'B2B' : 'B2C');
                }
              }}
              style={styles.picker}
              dropdownIconColor="#666"
              enabled={!isLoading}
            >
              <Picker.Item label="Select Customer" value="" />
              {filteredCustomers.map((customer, index) => (
                <Picker.Item key={`cust-${index}`} label={customer.name} value={customer.name} />
              ))}
            </Picker>
          </View>

          <Text style={styles.label}>Customer Phone</Text>
          <TextInput
            style={styles.input}
            value={formData.customerPhone}
            onChangeText={(value) => handleInputChange('customerPhone', value)}
            placeholder="Enter phone number"
            placeholderTextColor="#999"
            keyboardType="phone-pad"
          />

          {paymentTypes.length > 0 && (
            <>
              <Text style={styles.label}>Payment Type</Text>
              <View style={styles.pickerContainer}>
                <Picker
                  selectedValue={formData.paymentType}
                  onValueChange={(value) => handleInputChange('paymentType', value)}
                  style={styles.picker}
                >
                  <Picker.Item label="Select Payment Type" value="" />
                  {paymentTypes.map((type, index) => (
                    <Picker.Item key={`pay-${index}`} label={type.Name} value={type.Code} />
                  ))}
                </Picker>
              </View>

              {/* Show cash/credit inputs when half cash/credit is selected */}
              {formData.paymentType === 'HALF_CASH_CREDIT' && (
                <View style={styles.halfPaymentContainer}>
                  <Text style={styles.halfPaymentTitle}>Payment Split</Text>
                  <View style={styles.row}>
                    <View style={[styles.column, { flex: 1, marginRight: 10 }]}>
                      <Text style={styles.label}>Cash Amount (₹)</Text>
                      <TextInput
                        style={styles.input}
                        value={formData.cashAmount}
                        onChangeText={(value) => handleInputChange('cashAmount', value)}
                        placeholder="Cash amount"
                        keyboardType="decimal-pad"
                        placeholderTextColor="#999"
                      />
                    </View>
                    <View style={[styles.column, { flex: 1 }]}>
                      <Text style={styles.label}>Credit Amount (₹)</Text>
                      <TextInput
                        style={styles.input}
                        value={formData.creditAmount}
                        onChangeText={(value) => handleInputChange('creditAmount', value)}
                        placeholder="Credit amount"
                        keyboardType="decimal-pad"
                        placeholderTextColor="#999"
                      />
                    </View>
                  </View>
                </View>
              )}
            </>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Add Product</Text>
          
          <Text style={styles.label}>Product *</Text>
          <View style={styles.searchContainer}>
            <TextInput
              style={styles.searchInput}
              value={productSearch}
              onChangeText={setProductSearch}
              placeholder="Search product..."
              placeholderTextColor="#999"
            />
            <TouchableOpacity 
              style={[styles.voiceButton, isListeningProduct && styles.listeningButton]}
              onPress={() => isListeningProduct ? stopVoiceSearch('product') : startVoiceSearch('product')}
            >
              <Icon 
                name={isListeningProduct ? "mic-off" : "mic"} 
                size={20} 
                color={isListeningProduct ? "#fff" : "#6a11cb"} 
              />
            </TouchableOpacity>
          </View>
          <View style={styles.pickerContainer}>
            <Picker
              selectedValue={formData.selectedProduct}
              onValueChange={handleProductChange}
              style={styles.picker}
              dropdownIconColor="#666"
              enabled={!isLoading}
            >
              <Picker.Item label="Select Product" value="" />
              {filteredProducts.map((product, index) => (
                <Picker.Item key={`prod-${index}`} label={product.name} value={product.name} />
              ))}
            </Picker>
          </View>

          {isLoadingUnits ? (
            <ActivityIndicator size="small" color="#6a11cb" style={{ marginVertical: 10 }} />
          ) : productUnits.length > 0 && (
            <>
              <Text style={styles.label}>Unit *</Text>
              <View style={styles.pickerContainer}>
                <Picker
                  selectedValue={formData.selectedUnit}
                  onValueChange={handleUnitChange}
                  style={styles.picker}
                  dropdownIconColor="#666"
                >
                  {productUnits.map((unit, index) => (
                    <Picker.Item 
                      key={`unit-${index}`} 
                      label={`${unit.UOM} (₹${unit.SalRate})`} 
                      value={unit.UOM} 
                    />
                  ))}
                </Picker>
              </View>

              {formData.selectedUnit && (
                <View style={styles.stockInfoContainer}>
                  <View style={styles.stockRow}>
                    <Text style={styles.stockLabel}>Available Stock:</Text>
                    <Text style={styles.stockValue}>{formData.selectedStock}</Text>
                  </View>
                  <View style={styles.stockRow}>
                    <Text style={styles.stockLabel}>Godown:</Text>
                    <Text style={styles.stockValue}>{formData.selectedGodown} (ID: {formData.GID})</Text>
                  </View>
                </View>
              )}
            </>
          )}

          <View style={styles.row}>
            <View style={[styles.column, { flex: 1, marginRight: 10 }]}>
              <Text style={styles.label}>Quantity *</Text>
              <TextInput
                style={styles.input}
                value={formData.quantity}
                onChangeText={(value) => handleInputChange('quantity', value)}
                placeholder="0"
                keyboardType="numeric"
                placeholderTextColor="#999"
              />
            </View>
            <View style={[styles.column, { flex: 1 }]}>
              <Text style={styles.label}>Rate (₹) *</Text>
              <TextInput
                style={styles.input}
                value={formData.rate}
                onChangeText={(value) => handleInputChange('rate', value)}
                placeholder="0.00"
                keyboardType="decimal-pad"
                placeholderTextColor="#999"
                editable={formData.taxType === 'inc-tax'}
              />
            </View>
          </View>

          <View style={styles.row}>
            <View style={[styles.column, { flex: 1, marginRight: 10 }]}>
              <Text style={styles.label}>Size</Text>
              <TextInput
                style={styles.input}
                value={formData.size}
                onChangeText={(value) => handleInputChange('size', value)}
                placeholder="Enter size"
                placeholderTextColor="#999"
              />
            </View>
            <View style={[styles.column, { flex: 1 }]}>
              <Text style={styles.label}>Quality</Text>
              <TextInput
                style={styles.input}
                value={formData.quality}
                onChangeText={(value) => handleInputChange('quality', value)}
                placeholder="Enter quality"
                placeholderTextColor="#999"
              />
            </View>
          </View>

          <Text style={styles.label}>Tax Type</Text>
          <View style={styles.taxTypeContainer}>
            <TouchableOpacity
              style={[
                styles.taxOption,
                formData.taxType === 'exc-tax' && styles.taxOptionSelected
              ]}
              onPress={() => handleTaxTypeChange('exc-tax')}
            >
              <Text style={formData.taxType === 'exc-tax' ? styles.taxOptionTextSelected : styles.taxOptionText}>
                Exc. Tax
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[
                styles.taxOption,
                formData.taxType === 'inc-tax' && styles.taxOptionSelected
              ]}
              onPress={() => handleTaxTypeChange('inc-tax')}
            >
              <Text style={formData.taxType === 'inc-tax' ? styles.taxOptionTextSelected : styles.taxOptionText}>
                Inc. Tax
              </Text>
            </TouchableOpacity>
          </View>

          {formData.taxType === 'inc-tax' && formData.gstper > 0 && (
            <View style={styles.row}>
              <View style={[styles.column, { flex: 1 }]}>
                <Text style={styles.label}>GST Rate (%)</Text>
                <Text style={styles.input}>
                  {formData.gstper}%
                </Text>
              </View>
            </View>
          )}

          <TouchableOpacity style={styles.addButton} onPress={addEntry}>
            <Icon name="add" size={24} color="#fff" />
            <Text style={styles.addButtonText}>Add Item</Text>
          </TouchableOpacity>
        </View>

        {entries.length > 0 && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Items Added ({entries.length})</Text>
            <FlatList
              data={entries}
              renderItem={renderItem}
              keyExtractor={item => item.id}
              scrollEnabled={false}
            />
            
            <View style={styles.summaryContainer}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Subtotal:</Text>
                <Text style={styles.summaryValue}>₹{calculateSubtotal().toFixed(2)}</Text>
              </View>
              
              {calculateTotalTax() > 0 && (
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Total Tax:</Text>
                  <Text style={styles.summaryValue}>₹{calculateTotalTax().toFixed(2)}</Text>
                </View>
              )}
              
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Discount:</Text>
                <TextInput
                  style={[styles.input, styles.discountInput]}
                  value={formData.discount}
                  onChangeText={(value) => handleInputChange('discount', value)}
                  placeholder="0.00"
                  keyboardType="decimal-pad"
                  placeholderTextColor="#999"
                />
              </View>
              
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Labor Charge:</Text>
                <TextInput
                  style={[styles.input, styles.discountInput]}
                  value={formData.laborCharge}
                  onChangeText={(value) => handleInputChange('laborCharge', value)}
                  placeholder="0.00"
                  keyboardType="decimal-pad"
                  placeholderTextColor="#999"
                />
              </View>
              
              <View style={styles.divider} />
              
              <View style={[styles.summaryRow, { marginTop: 8 }]}>
                <Text style={[styles.summaryLabel, { fontWeight: 'bold', fontSize: 16 }]}>Grand Total:</Text>
                <Text style={[styles.summaryValue, { fontWeight: 'bold', fontSize: 16 }]}>
                  ₹{calculateGrandTotal().toFixed(2)}
                </Text>
              </View>
            </View>
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Additional Information</Text>
          <View style={styles.row}>
            <View style={[styles.column, { flex: 1, marginRight: 10 }]}>
              <Text style={styles.label}>Transport Number</Text>
              <TextInput
                style={styles.input}
                value={formData.transportNo}
                onChangeText={(value) => handleInputChange('transportNo', value)}
                placeholder="Enter transport number"
                placeholderTextColor="#999"
              />
            </View>
            <View style={[styles.column, { flex: 1 }]}>
              <Text style={styles.label}>Branch ID</Text>
              <TextInput
                style={styles.input}
                value={formData.branchId.toString()}
                onChangeText={(value) => handleInputChange('branchId', Number(value) || 1)}
                placeholder="Branch ID"
                keyboardType="numeric"
                placeholderTextColor="#999"
              />
            </View>
          </View>

          <View style={styles.row}>
            <View style={[styles.column, { flex: 1, marginRight: 10 }]}>
              <Text style={styles.label}>Godown ID</Text>
              <TextInput
                style={styles.input}
                value={formData.godownId.toString()}
                onChangeText={(value) => handleInputChange('godownId', Number(value) || 1)}
                placeholder="Godown ID"
                keyboardType="numeric"
                placeholderTextColor="#999"
              />
            </View>
            <View style={[styles.column, { flex: 1 }]}>
              <Text style={styles.label}>Account ID</Text>
              <TextInput
                style={styles.input}
                value={formData.accid.toString()}
                onChangeText={(value) => handleInputChange('accid', Number(value) || 1)}
                placeholder="Account ID"
                keyboardType="numeric"
                placeholderTextColor="#999"
              />
            </View>
          </View>
        </View>

        <View style={styles.buttonRow}>
          <TouchableOpacity 
            style={[styles.actionButton, { backgroundColor: '#4caf50' }]} 
            onPress={saveAll}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <Icon name="save" size={24} color="#fff" />
                <Text style={styles.actionButtonText}>Save Entry</Text>
              </>
            )}
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.actionButton, { backgroundColor: '#2196f3' }]} 
            onPress={generatePDF}
            disabled={entries.length === 0}
          >
            <Icon name="picture-as-pdf" size={24} color="#fff" />
            <Text style={styles.actionButtonText}>Generate PDF</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 16,
    color: '#666',
  },
  scrollContainer: {
    paddingBottom: 30,
  },
  header: {
    padding: 20,
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
    paddingBottom: 25,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 5,
    elevation: 8,
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    color: '#fff',
    textAlign: 'center',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginHorizontal: 16,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 15,
    color: '#333',
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    paddingBottom: 8,
  },
  label: {
    fontSize: 14,
    color: '#666',
    marginBottom: 6,
    fontWeight: '500',
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#333',
    marginBottom: 15,
    backgroundColor: '#fafafa',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  searchInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    color: '#333',
    backgroundColor: '#fafafa',
  },
  voiceButton: {
    marginLeft: 10,
    padding: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#6a11cb',
    backgroundColor: '#fff',
  },
  listeningButton: {
    backgroundColor: '#6a11cb',
  },
  pickerContainer: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    marginBottom: 15,
    overflow: 'hidden',
    backgroundColor: '#fafafa',
  },
  picker: {
    height: 50,
    color: '#333',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  column: {
    flexDirection: 'column',
  },
  taxTypeContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  taxOption: {
    flex: 1,
    padding: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#ddd',
    alignItems: 'center',
    marginHorizontal: 5,
    backgroundColor: '#fafafa',
  },
  taxOptionSelected: {
    backgroundColor: '#6a11cb',
    borderColor: '#6a11cb',
  },
  taxOptionText: {
    color: '#666',
    fontWeight: '500',
  },
  taxOptionTextSelected: {
    color: '#fff',
    fontWeight: '500',
  },
  addButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#6a11cb',
    padding: 14,
    borderRadius: 8,
    marginTop: 5,
  },
  addButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 10,
  },
  itemContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#f0f0f0',
  },
  itemDetails: {
    flex: 2,
  },
  itemProduct: {
    fontSize: 16,
    fontWeight: '500',
    color: '#333',
  },
  itemText: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  taxText: {
    fontSize: 13,
    color: '#4caf50',
    marginTop: 2,
    fontStyle: 'italic',
  },
  itemTotal: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  itemTotalText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
  },
  summaryContainer: {
    marginTop: 15,
    paddingTop: 15,
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  summaryLabel: {
    fontSize: 15,
    color: '#666',
  },
  summaryValue: {
    fontSize: 15,
    color: '#333',
    fontWeight: '500',
  },
  discountInput: {
    width: 120,
    textAlign: 'right',
    padding: 8,
    marginBottom: 0,
  },
  divider: {
    height: 1,
    backgroundColor: '#eee',
    marginVertical: 10,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginHorizontal: 16,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
    borderRadius: 8,
    marginHorizontal: 5,
  },
  actionButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 10,
  },
  stockInfoContainer: {
    marginTop: 10,
    padding: 10,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  stockRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  stockLabel: {
    fontSize: 14,
    color: '#495057',
    fontWeight: '500',
  },
  stockValue: {
    fontSize: 14,
    color: '#212529',
    fontWeight: '600',
  },
  halfPaymentContainer: {
    marginTop: 10,
    padding: 15,
    backgroundColor: '#f8f9fa',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#e9ecef',
  },
  halfPaymentTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#333',
    marginBottom: 10,
  },
});

export default SalesEntryScreen;