import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, FlatList } from 'react-native';
import axios from 'axios';

const PurchaseScreen = () => {
  const [sales, setSales] = useState([]);

  useEffect(() => {
    axios.get('https://your-api/sales')
      .then(res => setSales(res.data))
      .catch(err => console.error(err));
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>Sales Report</Text>
      <FlatList
        data={sales}
        keyExtractor={(item, index) => index.toString()}
        renderItem={({ item }) => (
          <View style={styles.item}>
            <Text>{item.product} - ₹{item.amount}</Text>
          </View>
        )}
      />
    </View>
  );
};

export default PurchaseScreen;

const styles = StyleSheet.create({
  container: { padding: 20 },
  heading: { fontSize: 24, fontWeight: 'bold', marginBottom: 10 },
  item: { padding: 10, borderBottomWidth: 1, borderColor: '#ccc' },
});
