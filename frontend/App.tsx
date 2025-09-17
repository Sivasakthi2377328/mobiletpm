import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import LoginScreen from './screens/LoginScreen';
import SignUpScreen from './screens/SignUpScreen';
import SalesScreen from './screens/SalesScreen'; 
import DashboardScreen from './screens/DashboardScreen';
import PurchaseScreen from './screens/PurchaseScreen';
import StockScreen from './screens/StockScreen';
import SalesEntryScreen from './screens/Sales/Salesentry';
import PurchaseEntryScreen from './screens/Purchase/PurchaseEntry';
import ReceiptEntryScreen from './screens/Payments/Receipt';
import ProductMasterwithoutnet from './screens/Product/Productwithout';
import Productmaster from './screens/Product/Productmaster';

// Or Home after login

const Stack = createNativeStackNavigator();

export default function App() {
  return (
    <NavigationContainer>
    <Stack.Navigator initialRouteName="Login" screenOptions={{ headerShown: false }}>
  <Stack.Screen name="Login" component={LoginScreen} />
  <Stack.Screen name="SignUp" component={SignUpScreen} />
  <Stack.Screen name="Dashboard" component={DashboardScreen} />
  <Stack.Screen name="Sales" component={SalesEntryScreen} />
  <Stack.Screen name="Purchase" component={PurchaseEntryScreen} />
  <Stack.Screen name="Stock" component={StockScreen} />
  <Stack.Screen name="Salesreport" component={StockScreen} />
  <Stack.Screen name="ReceiptEntry" component={ReceiptEntryScreen} />
  <Stack.Screen name="ProductMaster" component={Productmaster} />
  <Stack.Screen name="ProductMasterwithoutnet" component={ProductMasterwithoutnet} />
  

</Stack.Navigator>

    </NavigationContainer>
  );
}
