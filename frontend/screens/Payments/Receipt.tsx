import React, { useState, useEffect } from 'react';
import { 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  StyleSheet, 
  ScrollView, 
  ActivityIndicator,
  Alert,
  Platform,
  FlatList,
  CheckBox
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import DateTimePicker from '@react-native-community/datetimepicker';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { Baseurl, port } from '../../commonData';
import * as SQLite from 'expo-sqlite';

const ReceiptEntryScreen = () => {
  // Form state
  const [formData, setFormData] = useState({
    branch: '1',
    voucherNo: `SPTR/${Math.floor(Math.random() * 1000)}`,
    vDate: new Date(),
    name: '',
    payMode: 'CASH',
    refNo: '',
    remarks: '',
    chequeDate: new Date(),
    bank: '',
    accounts: '',
    shop: '',
    amount: '',
    discount: '',
    customerId: null,
  });

  // UI state
  const [loading, setLoading] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showChequeDatePicker, setShowChequeDatePicker] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [banks, setBanks] = useState([]);
  const [accountsList, setAccountsList] = useState([]);
  const [shops, setShops] = useState([]);
  const [customerBalance, setCustomerBalance] = useState([]);
  const [totalBalance, setTotalBalance] = useState(0);
  const [selectedBills, setSelectedBills] = useState([]);
  const [paymentResponse, setPaymentResponse] = useState(null);
  const [showLocalReceipts, setShowLocalReceipts] = useState(false);
  const [localReceipts, setLocalReceipts] = useState([]);
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  // Fetch initial data
  useEffect(() => {
    fetchCustomers();
    fetchReferenceData('BANK', setBanks);
    fetchReferenceData('ACCOUNT', setAccountsList);
    fetchReferenceData('SHOP', setShops);
    initDatabase();
  }, []);

  // Fetch customer balance when customer is selected
  useEffect(() => {
    if (formData.customerId) {
      fetchCustomerBalance(formData.customerId);
    }
  }, [formData.customerId]);

  // Update amount when selected bills change
  useEffect(() => {
    if (selectedBills.length > 0) {
      const totalAmount = selectedBills.reduce((sum, bill) => sum + (bill.Balance || 0), 0);
      handleChange('amount', totalAmount.toFixed(2));
    }
  }, [selectedBills]);

  const fetchCustomers = async () => {
    try {
      setLoading(true);
      const response = await fetch(`${Baseurl}/api/common/customer?status=S`);
      const data = await response.json();
      setCustomers(data);
    } catch (error) {
      Alert.alert('Error', 'Failed to fetch customers');
      console.error(error);
    } finally {
      setLoading(false);
    }
    
  };

  const fetchCustomerBalance = async (customerId) => {
    try {
      setLoading(true);
      const response = await fetch(
        `${Baseurl}/api/receipt/customerbalance?cusid=${customerId}&tdt=${new Date().toISOString()}&type=S&status=P&branch=1&paytype=1`
      );
      const data = await response.json();
      
      // Calculate total balance
      const balance = data.reduce((sum, item) => sum + (item.Balance || 0), 0);
      
      setCustomerBalance(data);
      setTotalBalance(balance);
      setSelectedBills([]); // Reset selected bills when customer changes
    } catch (error) {
      Alert.alert('Error', 'Failed to fetch customer balance');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const fetchReferenceData = async (group, setState) => {
    try {
      const response = await fetch(`${Baseurl}/api/common/referencevalue`);
      const data = await response.json();
      const filtered = data.filter(item => item.Group === "Payment Type");
      setState(filtered);
    } catch (error) {
      console.error(`Error fetching ${group} data:`, error);
    }
  };

  const handleChange = (name, value) => {
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleDateChange = (event, selectedDate) => {
    const currentDate = selectedDate || formData.vDate;
    setShowDatePicker(Platform.OS === 'ios');
    handleChange('vDate', currentDate);
  };

  const handleChequeDateChange = (event, selectedDate) => {
    const currentDate = selectedDate || formData.chequeDate;
    setShowChequeDatePicker(Platform.OS === 'ios');
    handleChange('chequeDate', currentDate);
  };

  const toggleBillSelection = (bill) => {
    setSelectedBills(prev => {
      const isSelected = prev.some(b => b.InvoiceNo === bill.InvoiceNo);
      if (isSelected) {
        return prev.filter(b => b.InvoiceNo !== bill.InvoiceNo);
      } else {
        return [...prev, bill];
      }
    });
  };

  const handleSave = async () => {
    try {
      if (!formData.customerId) {
        Alert.alert('Error', 'Please select a customer');
        return;
      }

      if (selectedBills.length === 0) {
        Alert.alert('Error', 'Please select at least one bill to pay');
        return;
      }

      setLoading(true);
      
      // Prepare payment details for each selected bill
      const paymentDetails = selectedBills.map(bill => ({
        CB_Cusid: formData.customerId,
        CB_Billno: bill.InvoiceNo,
        CB_BillDate: bill.InvoiceDate,
        CB_Branch: formData.branch,
        CB_TType: 'PAYMENT',
        CB_Date: new Date().toISOString(),
        CB_AmountIN: 0, // Paying the full balance of selected bill
        CB_AmountOUT: bill.Balance,
        CB_Disc: 0,
        CB_Status: 'S',
        CB_PType: formData.payMode,
        CB_RefNo: formData.refNo,
        CB_Remarks: formData.remarks,
        CB_CDate: new Date().toISOString(),
        CB_User: 1, // Replace with actual user ID
        CB_RcdStatus: 'P',
        CB_Bankid: formData.bank,
        CB_Voucher: formData.voucherNo,
        CB_Acc: formData.accounts,
        CB_UniqueNo: '', // Add if needed
        CB_PCash: formData.payMode === 'CASH' ? bill.Balance : 0,
        cb_credittype: "1",
        cb_accounts: formData.accounts
      }));

      // Send all payments
      const responses = await Promise.all(
        paymentDetails.map(payment => 
          fetch(`${Baseurl}/api/receipt/customerbalanceinsert`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify(payment),
          })
        )
      );

      // Check all responses
      const allSuccessful = responses.every(response => response.ok);
      
      if (allSuccessful) {
        const successMessage = `Successfully paid ${selectedBills.length} bill(s)`;
        setPaymentResponse({
          success: true,
          message: successMessage,
          paidBills: selectedBills.map(bill => bill.InvoiceNo),
          totalPaid: selectedBills.reduce((sum, bill) => sum + bill.Balance, 0)
        });
        
        Alert.alert('Success', successMessage);
        handleClear();
        // Refresh customer balance after saving
        if (formData.customerId) {
          fetchCustomerBalance(formData.customerId);
        }
      } else {
        throw new Error('Failed to save some payments');
      }
    } catch (error) {
      setPaymentResponse({
        success: false,
        message: error.message
      });
      Alert.alert('Error', error.message);
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const handleClear = () => {
    setFormData({
      branch: '1',
      voucherNo: `SPTR/${Math.floor(Math.random() * 1000)}`,
      vDate: new Date(),
      name: '',
      payMode: 'CASH',
      refNo: '',
      remarks: '',
      chequeDate: new Date(),
      bank: '',
      accounts: '',
      shop: '',
      amount: '',
      discount: '',
      customerId: null,
    });
    setCustomerBalance([]);
    setTotalBalance(0);
    setSelectedBills([]);
    setPaymentResponse(null);
  };

  const formatDate = (date) => {
    if (!date) return 'N/A';
    const d = new Date(date);
    return d.toLocaleDateString('en-US', {
      day: 'numeric',
      month: 'short',
      year: 'numeric'
    });
  };

  const formatCurrency = (amount) => {
    return parseFloat(amount || 0).toFixed(2);
  };

  const renderBillItem = ({ item }) => {
    const isSelected = selectedBills.some(b => b.InvoiceNo === item.InvoiceNo);
    return (
      <TouchableOpacity 
        style={[styles.billItem, isSelected && styles.selectedBillItem]}
        onPress={() => toggleBillSelection(item)}
      >
        <View style={styles.billCheckbox}>
          <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
            {isSelected && <Icon name="check" size={16} color="white" />}
          </View>
        </View>
        <View style={styles.billContent}>
          <View style={styles.billHeader}>
            <Text style={styles.billNo}>Invoice No: {item.InvoiceNo}</Text>
            <Text style={styles.billDate}>{formatDate(item.InvoiceDate)}</Text>
          </View>
          <View style={styles.billDetails}>
            <Text style={styles.billAmount}>Amount: ₹{formatCurrency(item.Amount)}</Text>
            <Text style={styles.billBalance}>Balance: ₹{formatCurrency(item.Balance)}</Text>
          </View>
        </View>
      </TouchableOpacity>
    );
  };

  const openDB = (name: string) => {
    if (typeof SQLite !== 'undefined' && SQLite && typeof SQLite.openDatabase === 'function') {
      return SQLite.openDatabase(name);
    }
    console.warn('SQLite not available - using stub');
    return {
      transaction: (txCallback: Function) => {
        txCallback({
          executeSql: (_sql: string, _params: any[] = [], success?: Function) => {
            success?.(null, { rows: { length: 0, _array: [] } });
          },
        });
      },
    };
  };

  const initDatabase = () => {
    const db = openDB('receipts.db');
    
    db.transaction(tx => {
      // Create receipts table
      tx.executeSql(`
        CREATE TABLE IF NOT EXISTS receipts (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          branch TEXT,
          voucherNo TEXT,
          vDate TEXT,
          customerId INTEGER,
          customerName TEXT,
          payMode TEXT,
          refNo TEXT,
          remarks TEXT,
          chequeDate TEXT,
          bank TEXT,
          accounts TEXT,
          shop TEXT,
          amount REAL,
          discount REAL,
          status TEXT DEFAULT 'pending',
          synced INTEGER DEFAULT 0,
          created_at TEXT
        );
      `);

      // Create receipt_bills table for selected bills
      tx.executeSql(`
        CREATE TABLE IF NOT EXISTS receipt_bills (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          receipt_id INTEGER,
          invoiceNo TEXT,
          invoiceDate TEXT,
          amount REAL,
          balance REAL,
          FOREIGN KEY (receipt_id) REFERENCES receipts (id)
        );
      `);
    });
  };

  const fetchLocalReceipts = () => {
    const db = openDB('receipts.db');
    
    db.transaction(tx => {
      tx.executeSql(
        `SELECT r.*, GROUP_CONCAT(rb.invoiceNo) as billNumbers,
         COUNT(rb.id) as billCount,
         SUM(rb.balance) as totalAmount
         FROM receipts r
         LEFT JOIN receipt_bills rb ON r.id = rb.receipt_id
         GROUP BY r.id
         ORDER BY r.created_at DESC`,
        [],
        (_, { rows: { _array } }) => {
          setLocalReceipts(_array);
        },
        (_, error) => {
          console.error('Error fetching local receipts:', error);
          return false;
        }
      );
    });
  };

  return (
    <View style={styles.container}>
      {loading && (
        <View style={styles.loadingOverlay}>
          <ActivityIndicator size="large" color="#3B82F6" />
        </View>
      )}

      <ScrollView contentContainerStyle={styles.scrollContainer}>
        <Text style={styles.header}>Receipt Entry</Text>
        
        {/* Payment Response Display */}
        {paymentResponse && (
          <View style={[
            styles.paymentResponse,
            paymentResponse.success ? styles.successResponse : styles.errorResponse
          ]}>
            <Icon 
              name={paymentResponse.success ? "check-circle" : "alert-circle"} 
              size={24} 
              color={paymentResponse.success ? "#10B981" : "#EF4444"} 
            />
            <Text style={styles.responseText}>{paymentResponse.message}</Text>
            {paymentResponse.success && (
              <View style={styles.paymentDetails}>
                <Text style={styles.detailText}>
                  Paid Bills: {paymentResponse.paidBills.join(', ')}
                </Text>
                <Text style={styles.detailText}>
                  Total Paid: ₹{formatCurrency(paymentResponse.totalPaid)}
                </Text>
              </View>
            )}
          </View>
        )}

        {/* Branch and Status */}
        <View style={styles.row}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Branch</Text>
            <View style={styles.pickerContainer}>
              <Picker
                selectedValue={formData.branch}
                onValueChange={(value) => handleChange('branch', value)}
                style={styles.picker}
              >
                <Picker.Item label="TPM" value="1" />
                <Picker.Item label="Other Branch" value="OTHER" />
              </Picker>
            </View>
          </View>
          
          <View style={styles.statusContainer}>
            <TouchableOpacity style={[styles.statusButton, styles.pendingButton]}>
              <Text style={styles.statusText}>Pending</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.statusButton, styles.closedButton]}>
              <Text style={styles.statusText}>Closed</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Voucher No and Date */}
        <View style={styles.row}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Voucher No</Text>
            <TextInput
              style={styles.input}
              value={formData.voucherNo}
              onChangeText={(value) => handleChange('voucherNo', value)}
              placeholder="Voucher number"
            />
          </View>
          
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Date</Text>
            <TouchableOpacity 
              style={styles.dateInput}
              onPress={() => setShowDatePicker(true)}
            >
              <Text>{formatDate(formData.vDate)}</Text>
              <Icon name="calendar" size={20} color="#666" />
            </TouchableOpacity>
            {showDatePicker && (
              <DateTimePicker
                value={formData.vDate}
                mode="date"
                display="default"
                onChange={handleDateChange}
              />
            )}
          </View>
        </View>

        {/* Customer Selection */}
        <View style={styles.row}>
          <View style={[styles.inputGroup, { flex: 1 }]}>
            <Text style={styles.label}>Customer</Text>
            <View style={styles.pickerContainer}>
              <Picker
                selectedValue={formData.customerId}
                onValueChange={(value) => {
                  const selectedCustomer = customers.find(c => c.ID === value);
                  handleChange('customerId', value);
                  handleChange('name', selectedCustomer?.Name || '');
                }}
                style={styles.picker}
              >
                <Picker.Item label="Select Customer" value={null} />
                {customers.map(customer => (
                  <Picker.Item 
                    key={customer.ID} 
                    label={customer.Name} 
                    value={customer.ID} 
                  />
                ))}
              </Picker>
            </View>
          </View>
        </View>

        {/* Customer Balance Section */}
        {formData.customerId && (
          <View style={styles.balanceSection}>
            <Text style={styles.sectionTitle}>Outstanding Bills</Text>
            <Text style={styles.selectInstructions}>Select bills to pay:</Text>
            
            {customerBalance.length > 0 ? (
              <FlatList
                data={customerBalance}
                renderItem={renderBillItem}
                keyExtractor={(item) => item.InvoiceNo}
                scrollEnabled={false}
              />
            ) : (
              <Text style={styles.noBillsText}>No outstanding bills found</Text>
            )}
            
            <View style={styles.totalBalanceContainer}>
              <Text style={styles.totalBalanceLabel}>Total Selected:</Text>
              <Text style={styles.totalBalanceAmount}>
                ₹{formatCurrency(selectedBills.reduce((sum, bill) => sum + (bill.Balance || 0), 0))}
              </Text>
            </View>
            <View style={styles.totalBalanceContainer}>
              <Text style={styles.totalBalanceLabel}>Total Outstanding:</Text>
              <Text style={styles.totalBalanceAmount}>₹{formatCurrency(totalBalance)}</Text>
            </View>
          </View>
        )}

        {/* Payment Mode */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Payment Mode</Text>
          <View style={styles.pickerContainer}>
            <Picker
              selectedValue={formData.payMode}
              onValueChange={(value) => handleChange('payMode', value)}
              style={styles.picker}
            >
              <Picker.Item label="Cash" value="CASH" />
              <Picker.Item label="Cheque" value="CHEQUE" />
              <Picker.Item label="Card" value="CARD" />
              <Picker.Item label="Online" value="ONLINE" />
            </Picker>
          </View>
        </View>

        {/* Reference Number */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Reference No</Text>
          <TextInput
            style={styles.input}
            value={formData.refNo}
            onChangeText={(value) => handleChange('refNo', value)}
            placeholder="Reference number"
          />
        </View>

        {/* Cheque Date (conditional) */}
        {formData.payMode === 'CHEQUE' && (
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Cheque Date</Text>
            <TouchableOpacity 
              style={styles.dateInput}
              onPress={() => setShowChequeDatePicker(true)}
            >
              <Text>{formatDate(formData.chequeDate)}</Text>
              <Icon name="calendar" size={20} color="#666" />
            </TouchableOpacity>
            {showChequeDatePicker && (
              <DateTimePicker
                value={formData.chequeDate}
                mode="date"
                display="default"
                onChange={handleChequeDateChange}
              />
            )}
          </View>
        )}

        {/* Bank, Accounts, Shop */}
        <View style={styles.row}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Bank</Text>
            <View style={styles.pickerContainer}>
              <Picker
                selectedValue={formData.bank}
                onValueChange={(value) => handleChange('bank', value)}
                style={styles.picker}
              >
                <Picker.Item label="Select Bank" value="" />
                {banks.map(bank => (
                  <Picker.Item 
                    key={bank.Code} 
                    label={bank.Name} 
                    value={bank.Code} 
                  />
                ))}
              </Picker>
            </View>
          </View>
          
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Accounts</Text>
            <View style={styles.pickerContainer}>
              <Picker
                selectedValue={formData.accounts}
                onValueChange={(value) => handleChange('accounts', value)}
                style={styles.picker}
              >
                <Picker.Item label="Select Account" value="" />
                {accountsList.map(account => (
                  <Picker.Item 
                    key={account.Code} 
                    label={account.Name} 
                    value={account.Code} 
                  />
                ))}
              </Picker>
            </View>
          </View>
        </View>

        <View style={styles.inputGroup}>
          <Text style={styles.label}>Shop</Text>
          <View style={styles.pickerContainer}>
            <Picker
              selectedValue={formData.shop}
              onValueChange={(value) => handleChange('shop', value)}
              style={styles.picker}
            >
              <Picker.Item label="Select Shop" value="" />
              {shops.map(shop => (
                <Picker.Item 
                  key={shop.Code} 
                  label={shop.Name} 
                  value={shop.Code} 
                />
              ))}
            </Picker>
          </View>
        </View>

        {/* Amount and Discount */}
        <View style={styles.row}>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Amount</Text>
            <TextInput
              style={styles.input}
              value={formData.amount}
              onChangeText={(value) => handleChange('amount', value)}
              placeholder="0.00"
              keyboardType="numeric"
              editable={false} // Amount is auto-calculated from selected bills
            />
          </View>
          
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Discount</Text>
            <TextInput
              style={styles.input}
              value={formData.discount}
              onChangeText={(value) => handleChange('discount', value)}
              placeholder="0.00"
              keyboardType="numeric"
            />
          </View>
        </View>

        {/* Remarks */}
        <View style={styles.inputGroup}>
          <Text style={styles.label}>Remarks</Text>
          <TextInput
            style={[styles.input, styles.remarksInput]}
            value={formData.remarks}
            onChangeText={(value) => handleChange('remarks', value)}
            placeholder="Additional notes"
            multiline
            numberOfLines={3}
          />
        </View>

        {/* Action Buttons */}
        <View style={styles.buttonRow}>
          <TouchableOpacity 
            style={[styles.button, styles.clearButton]}
            onPress={handleClear}
          >
            <Text style={styles.buttonText}>CLEAR</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={[styles.button, styles.saveButton]}
            onPress={handleSave}
            disabled={selectedBills.length === 0}
          >
            <Text style={styles.buttonText}>
              PAY ₹{formatCurrency(selectedBills.reduce((sum, bill) => sum + (bill.Balance || 0), 0))}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Balance Display */}
        <View style={styles.balanceContainer}>
          <Text style={styles.balanceText}>
            Remaining Balance: ₹{formatCurrency(
              totalBalance - selectedBills.reduce((sum, bill) => sum + (bill.Balance || 0), 0)
            )}
          </Text>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  scrollContainer: {
    padding: 16,
    paddingBottom: 32,
  },
  loadingOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(255,255,255,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  header: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 24,
    color: '#333',
    textAlign: 'center',
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  inputGroup: {
    marginBottom: 16,
    flex: 1,
    marginRight: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '500',
    marginBottom: 8,
    color: '#555',
  },
  input: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
  },
  remarksInput: {
    height: 80,
    textAlignVertical: 'top',
  },
  pickerContainer: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    overflow: 'hidden',
  },
  picker: {
    height: 50,
  },
  dateInput: {
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginBottom: 16,
  },
  statusButton: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 4,
    marginLeft: 8,
  },
  pendingButton: {
    backgroundColor: '#FEF3C7',
    borderWidth: 1,
    borderColor: '#F59E0B',
  },
  closedButton: {
    backgroundColor: '#D1FAE5',
    borderWidth: 1,
    borderColor: '#10B981',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 24,
  },
  button: {
    flex: 1,
    padding: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: 8,
  },
  saveButton: {
    backgroundColor: '#3B82F6',
  },
  clearButton: {
    backgroundColor: '#EF4444',
  },
  buttonText: {
    color: '#fff',
    fontWeight: 'bold',
    fontSize: 16,
  },
  balanceContainer: {
    marginTop: 24,
    padding: 16,
    backgroundColor: '#EFF6FF',
    borderRadius: 8,
    alignItems: 'center',
  },
  balanceText: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#1E40AF',
  },
  balanceSection: {
    backgroundColor: '#fff',
    borderRadius: 8,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 12,
    color: '#333',
  },
  selectInstructions: {
    color: '#666',
    marginBottom: 8,
    fontStyle: 'italic',
  },
  billItem: {
    borderBottomWidth: 1,
    borderBottomColor: '#eee',
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  selectedBillItem: {
    backgroundColor: '#F0FDF4',
  },
  billCheckbox: {
    marginRight: 12,
  },
  checkbox: {
    width: 24,
    height: 24,
    borderRadius: 4,
    borderWidth: 2,
    borderColor: '#9CA3AF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkboxSelected: {
    backgroundColor: '#10B981',
    borderColor: '#10B981',
  },
  billContent: {
    flex: 1,
  },
  billHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  billNo: {
    fontWeight: 'bold',
    color: '#333',
  },
  billDate: {
    color: '#666',
  },
  billDetails: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  billAmount: {
    color: '#333',
  },
  billBalance: {
    fontWeight: 'bold',
    color: '#EF4444',
  },
  totalBalanceContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#ddd',
  },
  totalBalanceLabel: {
    fontWeight: 'bold',
    fontSize: 14,
  },
  totalBalanceAmount: {
    fontWeight: 'bold',
    fontSize: 14,
    color: '#EF4444',
  },
  noBillsText: {
    textAlign: 'center',
    color: '#666',
    paddingVertical: 16,
  },
  paymentResponse: {
    padding: 16,
    borderRadius: 8,
    marginBottom: 16,
    flexDirection: 'column',
    alignItems: 'center',
    borderWidth: 1,
  },
  successResponse: {
    backgroundColor: '#ECFDF5',
    borderColor: '#A7F3D0',
  },
  errorResponse: {
    backgroundColor: '#FEF2F2',
    borderColor: '#FECACA',
  },
  responseText: {
    marginTop: 8,
    textAlign: 'center',
    fontWeight: '500',
  },
  paymentDetails: {
    marginTop: 12,
    width: '100%',
  },
  detailText: {
    fontSize: 14,
    marginTop: 4,
    color: '#4B5563',
  },
});

export default ReceiptEntryScreen;