import React, { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet,
  Platform, Alert, FlatList, KeyboardAvoidingView
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import Icon from 'react-native-vector-icons/MaterialIcons';
import { LinearGradient } from 'expo-linear-gradient';

const PurchaseEntryScreen = () => {
  const [supplierName, setSupplierName] = useState('');
  const [productList] = useState(["Raw Material A", "Raw Material B", "Packaging", "Equipment"]); // Example
  const [selectedProduct, setSelectedProduct] = useState('');
  const [quantity, setQuantity] = useState('');
  const [rate, setRate] = useState('');
  const [taxType, setTaxType] = useState('no-tax'); // 'tax' or 'no-tax'
  const [taxRate, setTaxRate] = useState('18'); // Default GST rate
  const [transportNo, setTransportNo] = useState('');
  const [entries, setEntries] = useState([]);

  const addEntry = () => {
    if (!selectedProduct || !quantity || !rate) {
      Alert.alert("Validation", "Please select product, quantity and rate.");
      return;
    }
    
    const baseAmount = Number(quantity) * Number(rate);
    let taxAmount = 0;
    
    if (taxType === 'tax') {
      taxAmount = baseAmount * (Number(taxRate) / 100);
    }
    
    const newEntry = {
      id: Date.now().toString(),
      product: selectedProduct,
      qty: Number(quantity),
      rate: Number(rate),
      taxType,
      taxRate: taxType === 'tax' ? Number(taxRate) : 0,
      baseAmount,
      taxAmount,
      total: baseAmount + taxAmount
    };
    
    setEntries([...entries, newEntry]);
    setSelectedProduct('');
    setQuantity('');
    setRate('');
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

  const calculateGrandTotal = () => {
    return calculateSubtotal() + calculateTotalTax();
  };

  const saveAll = () => {
    if (!supplierName || entries.length === 0) {
      Alert.alert("Validation", "Please enter supplier name and add at least one item.");
      return;
    }
    
    const data = {
      supplierName,
      items: entries,
      subtotal: calculateSubtotal(),
      totalTax: calculateTotalTax(),
      grandTotal: calculateGrandTotal(),
      transportNo,
      date: new Date().toISOString(),
      taxType
    };
    
    console.log("Final Purchase Entry:", data);
    Alert.alert("Success", "Purchase entry saved successfully!");
    // Here you would typically send data to your backend
  };

  const renderItem = ({ item }) => (
    <View style={styles.itemContainer}>
      <View style={styles.itemDetails}>
        <Text style={styles.itemProduct}>{item.product}</Text>
        <Text style={styles.itemText}>Qty: {item.qty} × ₹{item.rate.toFixed(2)}</Text>
        {item.taxType === 'tax' && (
          <Text style={styles.taxText}>Tax: {item.taxRate}% (₹{item.taxAmount.toFixed(2)})</Text>
        )}
      </View>
      <View style={styles.itemTotal}>
        <Text style={styles.itemTotalText}>₹{item.total.toFixed(2)}</Text>
        <TouchableOpacity onPress={() => removeEntry(item.id)}>
          <Icon name="delete" size={20} color="#ff4444" />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <ScrollView contentContainerStyle={styles.scrollContainer}>
        <LinearGradient
          colors={['#2575fc', '#4a00e0']}
          style={styles.header}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
        >
          <Text style={styles.title}>New Purchase Entry</Text>
        </LinearGradient>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Supplier Information</Text>
          <Text style={styles.label}>Supplier Name *</Text>
          <TextInput
            style={styles.input}
            value={supplierName}
            onChangeText={setSupplierName}
            placeholder="Enter supplier name"
            placeholderTextColor="#999"
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Add Product</Text>
          
          <Text style={styles.label}>Product *</Text>
          <View style={styles.pickerContainer}>
            <Picker
              selectedValue={selectedProduct}
              onValueChange={setSelectedProduct}
              style={styles.picker}
              dropdownIconColor="#666"
            >
              <Picker.Item label="Select Product" value="" />
              {productList.map((p, index) => (
                <Picker.Item key={index} label={p} value={p} />
              ))}
            </Picker>
          </View>

          <View style={styles.row}>
            <View style={[styles.column, { flex: 1, marginRight: 10 }]}>
              <Text style={styles.label}>Quantity *</Text>
              <TextInput
                style={styles.input}
                value={quantity}
                onChangeText={setQuantity}
                placeholder="0"
                keyboardType="numeric"
                placeholderTextColor="#999"
              />
            </View>
            <View style={[styles.column, { flex: 1 }]}>
              <Text style={styles.label}>Rate (₹) *</Text>
              <TextInput
                style={styles.input}
                value={rate}
                onChangeText={setRate}
                placeholder="0.00"
                keyboardType="decimal-pad"
                placeholderTextColor="#999"
              />
            </View>
          </View>

          <Text style={styles.label}>Tax Type</Text>
          <View style={styles.taxTypeContainer}>
            <TouchableOpacity
              style={[
                styles.taxOption,
                taxType === 'no-tax' && styles.taxOptionSelected
              ]}
              onPress={() => setTaxType('no-tax')}
            >
              <Text style={taxType === 'no-tax' ? styles.taxOptionTextSelected : styles.taxOptionText}>
                No Tax
              </Text>
            </TouchableOpacity>
            
            <TouchableOpacity
              style={[
                styles.taxOption,
                taxType === 'tax' && styles.taxOptionSelected
              ]}
              onPress={() => setTaxType('tax')}
            >
              <Text style={taxType === 'tax' ? styles.taxOptionTextSelected : styles.taxOptionText}>
                With Tax
              </Text>
            </TouchableOpacity>
          </View>

          {taxType === 'tax' && (
            <View style={styles.row}>
              <View style={[styles.column, { flex: 1 }]}>
                <Text style={styles.label}>Tax Rate (%)</Text>
                <Picker
                  selectedValue={taxRate}
                  onValueChange={setTaxRate}
                  style={[styles.picker, { height: 50 }]}
                >
                  <Picker.Item label="5%" value="5" />
                  <Picker.Item label="12%" value="12" />
                  <Picker.Item label="18%" value="18" />
                  <Picker.Item label="28%" value="28" />
                </Picker>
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
          <Text style={styles.label}>Transport Number</Text>
          <TextInput
            style={styles.input}
            value={transportNo}
            onChangeText={setTransportNo}
            placeholder="Enter transport number"
            placeholderTextColor="#999"
          />
        </View>

        <TouchableOpacity style={styles.saveButton} onPress={saveAll}>
          <LinearGradient
            colors={['#4caf50', '#2e7d32']}
            style={styles.gradientButton}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            <Icon name="save" size={24} color="#fff" />
            <Text style={styles.saveButtonText}>Save Purchase Entry</Text>
          </LinearGradient>
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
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
    backgroundColor: '#2575fc',
    borderColor: '#2575fc',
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
    backgroundColor: '#2575fc',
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
  divider: {
    height: 1,
    backgroundColor: '#eee',
    marginVertical: 10,
  },
  saveButton: {
    marginHorizontal: 16,
    borderRadius: 8,
    overflow: 'hidden',
  },
  gradientButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  saveButtonText: {
    color: '#fff',
    fontSize: 18,
    fontWeight: 'bold',
    marginLeft: 10,
  },
});

export default PurchaseEntryScreen;