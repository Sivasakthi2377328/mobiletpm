import React, { useEffect, useState } from 'react';
import {
  View, Text, StyleSheet, FlatList, RefreshControl, ActivityIndicator,
  TouchableOpacity, Platform, Image, Animated, KeyboardAvoidingView
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import axios from 'axios';
import { Picker } from '@react-native-picker/picker';
import { LinearGradient } from 'expo-linear-gradient';
import Icon from 'react-native-vector-icons/MaterialIcons';

// Types
type SaleItem = {
  BillNo: string;
  Customer: string;
  Date: string;
  Net: number;
  GSTNo?: string;
  Status?: string;
};

type Branch = {
  id: number;
  name: string;
  code?: string;
};

const SalesBillwiseScreen = () => {
  // State
  const [sales, setSales] = useState<SaleItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Filters
  const [fdate, setFdate] = useState(new Date());
  const [tdate, setTdate] = useState(new Date());
  const [showFDatePicker, setShowFDatePicker] = useState(false);
  const [showTDatePicker, setShowTDatePicker] = useState(false);
  const [selectedBranch, setSelectedBranch] = useState<number | null>(null);
  const [branches, setBranches] = useState<Branch[]>([]);
  
  // Animation
  const buttonScale = new Animated.Value(1);

  // Format date for display
  const formatDisplayDate = (date: Date) => {
    return date.toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    });
  };

  // Format date for API
  const formatAPIDate = (date: Date) => {
    return `${date.getFullYear()}${(date.getMonth() + 1)
      .toString()
      .padStart(2, '0')}${date.getDate().toString().padStart(2, '0')}`;
  };

  // Fetch sales data
  const fetchSales = async () => {
    try {
      setError(null);
      setLoading(true);
      
      const res = await axios.get('http://localhost:5000/api/sales/billwise', {
        params: {
          fdate: formatAPIDate(fdate),
          tdate: formatAPIDate(tdate),
          branch: selectedBranch || '',
          paytype: '',
          status: '0',
          type: ''
        }
      });
      
      setSales(res.data);
    } catch (err) {
      setError(err.message || 'Failed to fetch sales data');
      console.error('Fetch Error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Fetch branches
  const fetchBranches = async () => {
    try {
      const res = await axios.get('http://localhost:5000/api/common/branch');
      setBranches(res.data);
      if (res.data.length > 0) {
        setSelectedBranch(res.data[0].id);
      }
    } catch (err) {
      setError('Failed to load branches');
      console.error('Branch Fetch Error:', err);
    }
  };

  // Button press animation
  const animateButtonPress = () => {
    Animated.sequence([
      Animated.timing(buttonScale, {
        toValue: 0.95,
        duration: 100,
        useNativeDriver: true,
      }),
      Animated.timing(buttonScale, {
        toValue: 1,
        duration: 100,
        useNativeDriver: true,
      })
    ]).start();
  };

  // Initial load
  useEffect(() => {
    fetchBranches();
    fetchSales();
  }, []);

  // Refresh control
  const onRefresh = () => {
    setRefreshing(true);
    fetchSales();
  };

  // Render sale item
  const renderItem = ({ item }: { item: SaleItem }) => (
    <TouchableOpacity 
      style={styles.card}
      activeOpacity={0.8}
      onPress={() => {/* Navigate to detail view */}}
    >
      <View style={styles.cardHeader}>
        <Text style={styles.invoiceNumber}>#{item.BillNo}</Text>
        <View style={[
          styles.statusBadge,
          item.Status === 'Active' ? styles.activeBadge : styles.closedBadge
        ]}>
          <Text style={styles.statusText}>{item.Status || 'Active'}</Text>
        </View>
      </View>
      
      <Text style={styles.customerName}>{item.Customer || 'No Customer'}</Text>
      
      <View style={styles.cardFooter}>
        <Text style={styles.dateText}>
          <Icon name="event" size={14} color="#666" /> {item.Date}
        </Text>
        <Text style={styles.amount}>₹{item.Net?.toFixed(2) || '0.00'}</Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      {/* Header */}
      <LinearGradient
        colors={['#6a11cb', '#2575fc']}
        style={styles.header}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
      >
        <Text style={styles.headerTitle}>Sales Report</Text>
        <Text style={styles.headerSubtitle}>Track your business performance</Text>
      </LinearGradient>

      {/* Content */}
      <View style={styles.content}>
        {/* Filters */}
        <View style={styles.filterContainer}>
          <Text style={styles.filterTitle}>Filters</Text>
          
          {/* Date Range */}
          <View style={styles.dateRow}>
            <TouchableOpacity 
              style={styles.dateInput}
              onPress={() => setShowFDatePicker(true)}
            >
              <Icon name="calendar-today" size={18} color="#666" />
              <Text style={styles.dateInputText}>
                {formatDisplayDate(fdate)}
              </Text>
            </TouchableOpacity>
            
            <Text style={styles.dateSeparator}>to</Text>
            
            <TouchableOpacity 
              style={styles.dateInput}
              onPress={() => setShowTDatePicker(true)}
            >
              <Icon name="calendar-today" size={18} color="#666" />
              <Text style={styles.dateInputText}>
                {formatDisplayDate(tdate)}
              </Text>
            </TouchableOpacity>
          </View>
          
          {/* Branch Picker */}
          <View style={styles.pickerContainer}>
            <Icon name="store" size={18} color="#666" style={styles.pickerIcon} />
            <Picker
              selectedValue={selectedBranch}
              onValueChange={(itemValue) => setSelectedBranch(itemValue)}
              style={styles.picker}
              dropdownIconColor="#666"
            >
              {branches.map((branch) => (
                <Picker.Item 
                  key={branch.id} 
                  label={branch.name} 
                  value={branch.id} 
                />
              ))}
            </Picker>
          </View>
          
          {/* Apply Button */}
          <Animated.View style={{ transform: [{ scale: buttonScale }] }}>
            <TouchableOpacity 
              style={styles.applyButton}
              onPress={() => {
                animateButtonPress();
                fetchSales();
              }}
              activeOpacity={0.7}
            >
              <LinearGradient
                colors={['#6a11cb', '#2575fc']}
                style={styles.buttonGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                <Icon name="search" size={20} color="#fff" />
                <Text style={styles.applyButtonText}>Apply Filters</Text>
              </LinearGradient>
            </TouchableOpacity>
          </Animated.View>
        </View>
        
        {/* Results */}
        {error ? (
          <View style={styles.errorContainer}>
            <Icon name="error-outline" size={40} color="#ff4444" />
            <Text style={styles.errorText}>{error}</Text>
            <TouchableOpacity 
              style={styles.retryButton}
              onPress={fetchSales}
            >
              <Text style={styles.retryButtonText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : loading && !refreshing ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#6a11cb" />
          </View>
        ) : (
          <FlatList
            data={sales}
            keyExtractor={(item, index) => `${item.BillNo}-${index}`}
            renderItem={renderItem}
            refreshControl={
              <RefreshControl 
                refreshing={refreshing} 
                onRefresh={onRefresh}
                colors={['#6a11cb']}
                tintColor="#6a11cb"
              />
            }
            ListEmptyComponent={
              <View style={styles.emptyContainer}>
                <Icon name="receipt" size={50} color="#ccc" />
                <Text style={styles.emptyText}>No sales records found</Text>
                <Text style={styles.emptySubtext}>Try adjusting your filters</Text>
              </View>
            }
            contentContainerStyle={styles.listContent}
            showsVerticalScrollIndicator={false}
          />
        )}
      </View>
      
      {/* Date Pickers */}
      {showFDatePicker && (
        <DateTimePicker
          value={fdate}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(_, date) => {
            setShowFDatePicker(false);
            if (date) setFdate(date);
          }}
          maximumDate={new Date()}
        />
      )}
      {showTDatePicker && (
        <DateTimePicker
          value={tdate}
          mode="date"
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(_, date) => {
            setShowTDatePicker(false);
            if (date) setTdate(date);
          }}
          minimumDate={fdate}
          maximumDate={new Date()}
        />
      )}
    </KeyboardAvoidingView>
  );
};

// Styles
const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8f9fa',
  },
  header: {
    padding: 24,
    paddingTop: Platform.OS === 'ios' ? 50 : 24,
    paddingBottom: 30,
    borderBottomLeftRadius: 20,
    borderBottomRightRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },
  headerTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 5,
  },
  headerSubtitle: {
    fontSize: 16,
    color: 'rgba(255,255,255,0.8)',
  },
  content: {
    flex: 1,
    padding: 16,
    marginTop: -20,
  },
  filterContainer: {
    backgroundColor: '#fff',
    borderRadius: 15,
    padding: 20,
    marginBottom: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  filterTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 15,
    color: '#333',
  },
  dateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 15,
  },
  dateInput: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    borderRadius: 10,
    padding: 15,
    marginHorizontal: 5,
  },
  dateInputText: {
    marginLeft: 10,
    fontSize: 14,
    color: '#333',
  },
  dateSeparator: {
    marginHorizontal: 5,
    color: '#666',
    fontSize: 14,
  },
  pickerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
    borderRadius: 10,
    marginBottom: 20,
    paddingLeft: 15,
  },
  pickerIcon: {
    marginRight: 10,
  },
  picker: {
    flex: 1,
    height: 50,
    color: '#333',
  },
  applyButton: {
    borderRadius: 10,
    overflow: 'hidden',
  },
  buttonGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 15,
  },
  applyButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
    marginLeft: 10,
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 5,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  invoiceNumber: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#333',
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  activeBadge: {
    backgroundColor: 'rgba(76, 175, 80, 0.2)',
  },
  closedBadge: {
    backgroundColor: 'rgba(244, 67, 54, 0.2)',
  },
  statusText: {
    fontSize: 12,
    fontWeight: '600',
  },
  customerName: {
    fontSize: 16,
    color: '#444',
    marginBottom: 15,
  },
  cardFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dateText: {
    fontSize: 13,
    color: '#666',
    flexDirection: 'row',
    alignItems: 'center',
  },
  amount: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#6a11cb',
  },
  listContent: {
    paddingBottom: 20,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  errorText: {
    fontSize: 16,
    color: '#ff4444',
    marginVertical: 15,
    textAlign: 'center',
  },
  retryButton: {
    backgroundColor: '#6a11cb',
    paddingHorizontal: 25,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#fff',
    fontWeight: 'bold',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 40,
  },
  emptyText: {
    fontSize: 18,
    color: '#888',
    marginTop: 15,
    fontWeight: '500',
  },
  emptySubtext: {
    fontSize: 14,
    color: '#aaa',
    marginTop: 5,
  },
});

export default SalesBillwiseScreen;