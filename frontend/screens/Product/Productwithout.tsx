import React, { useState, useEffect } from "react";
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Modal,
  RefreshControl,
  ScrollView,
  Dimensions,
  SafeAreaView,
  TextInput,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Switch,
} from "react-native";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { Baseurl, port } from "../../commonData";
//import * as SQLite from 'expo-sqlite';
import * as SQLite from 'expo-sqlite';

import AsyncStorage from '@react-native-async-storage/async-storage';

// Safe DB helper: use real expo-sqlite when available, otherwise a no-op stub
const openDB = (name: string) => {
  // expo-sqlite may be undefined in some environments (web / tests) — guard it
  if (typeof SQLite !== 'undefined' && SQLite && typeof (SQLite as any).openDatabase === 'function') {
    return (SQLite as any).openDatabase(name);
  }

  console.warn('expo-sqlite not available. SQLite calls will be no-ops. Install expo-sqlite or react-native-sqlite-storage and rebuild.');
  // Minimal stub with transaction/executeSql to avoid crashes in JS — no persistent storage
  return {
    transaction: (txCallback: Function) => {
      try {
        txCallback({
          executeSql: (_sql: string, _params: any[] = [], success?: Function) => {
            if (typeof success === 'function') {
              success(null, { rows: { length: 0, _array: [] } });
            }
          },
        });
      } catch (e) {
        console.warn('SQLite stub transaction error', e);
      }
    },
  };
};

const { width, height } = Dimensions.get("window");

// Database configuration
const DEFAULT_CONFIG = {
  ip: Baseurl,
  port: port,
  database: 'ProductDatabase',
  username: '', // Add username field
  password: '', // Add password field
  useWindowsAuth: false, // Add Windows authentication option
};

export default function ProductMasterwithoutnet() {
  const [products, setProducts] = useState([]);
  const [filteredProducts, setFilteredProducts] = useState([]);
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [productUnits, setProductUnits] = useState([]);
  const [showUnits, setShowUnits] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  const [sortOption, setSortOption] = useState("name");
  const [showSortOptions, setShowSortOptions] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState(null);
  const [syncing, setSyncing] = useState(false);
  const [dbConfig, setDbConfig] = useState(DEFAULT_CONFIG);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [tempConfig, setTempConfig] = useState(DEFAULT_CONFIG);
  const [configErrors, setConfigErrors] = useState({});

  // Initialize database and load config
  useEffect(() => {
    loadDbConfig();
  }, []);

  // Load database configuration from storage
  const loadDbConfig = async () => {
    try {
      const savedConfig = await AsyncStorage.getItem('dbConfig');
      if (savedConfig) {
        const config = JSON.parse(savedConfig);
        setDbConfig(config);
        setTempConfig(config);
        initDatabase(config);
        checkAndLoadData(config);
      } else {
        initDatabase(DEFAULT_CONFIG);
        checkAndLoadData(DEFAULT_CONFIG);
      }
    } catch (error) {
      console.error('Error loading config:', error);
      initDatabase(DEFAULT_CONFIG);
      checkAndLoadData(DEFAULT_CONFIG);
    }
  };

  // Validate configuration
  const validateConfig = (config) => {
    const errors = {};
    
    // Validate IP address
    if (!config.ip || config.ip.trim() === '') {
      errors.ip = 'IP address is required';
    } else if (!/^(\d{1,3}\.){3}\d{1,3}$/.test(config.ip)) {
      errors.ip = 'Please enter a valid IP address';
    }
    
    // Validate port
    if (!config.port || config.port === 0) {
      errors.port = 'Port is required';
    } else if (config.port < 1 || config.port > 65535) {
      errors.port = 'Port must be between 1 and 65535';
    }
    
    // Validate database name
    if (!config.database || config.database.trim() === '') {
      errors.database = 'Database name is required';
    }
    
    // Validate credentials if not using Windows auth
    if (!config.useWindowsAuth) {
      if (!config.username || config.username.trim() === '') {
        errors.username = 'Username is required for SQL authentication';
      }
      if (!config.password || config.password.trim() === '') {
        errors.password = 'Password is required for SQL authentication';
      }
    }
    
    setConfigErrors(errors);
    return Object.keys(errors).length === 0;
  };

  // Save database configuration to storage
  const saveDbConfig = async (config) => {
    if (!validateConfig(config)) {
      Alert.alert("Validation Error", "Please fix the errors before saving.");
      return;
    }
    
    try {
      await AsyncStorage.setItem('dbConfig', JSON.stringify(config));
      setDbConfig(config);
      setTempConfig(config);
      Alert.alert("Success", "Database configuration saved!");
      setShowConfigModal(false);
      setConfigErrors({});
      
      // Reinitialize with new config
      initDatabase(config);
      checkAndLoadData(config);
    } catch (error) {
      Alert.alert("Error", "Failed to save configuration");
      console.error('Error saving config:', error);
    }
  };

  // Test connection to server (call backend endpoint directly; detect SQL port misuse)
  const testConnection = async (config) => {
    if (!validateConfig(config)) {
      Alert.alert("Validation Error", "Please fix the errors before testing.");
      return;
    }

    // Common mistake: using SQL Server port (1433) instead of backend HTTP port
    if (Number(config.port) === 1433) {
      Alert.alert(
        "SQL Port Detected",
        "Port 1433 is the SQL Server port (TDS). The mobile app must call an HTTP backend that connects to SQL Server. Change the port to your backend HTTP port (e.g. 3000/5000) or configure a backend endpoint."
      );
      return;
    }

   const endpoint = `${Baseurl}/api/common/test`;
    const payload = {
      server: config.ip,
      port: config.port,
      database: config.database,
      useWindowsAuth: config.useWindowsAuth,
      username: config.username,
      password: config.password,
    };

    const controller = new AbortController();
    const timeoutMs = 7000;
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      setLoading(true);
      const resp = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      if (resp.ok) {
        Alert.alert("Success", "Connection test successful!");
        return;
      }

      const text = await resp.text();
      try {
        const parsed = JSON.parse(text);
        Alert.alert("Error", parsed.message || JSON.stringify(parsed));
      } catch {
        Alert.alert("Error", `Server responded ${resp.status}: ${text || resp.statusText}`);
      }
    } catch (err) {
      clearTimeout(timeoutId);
      if (err.name === "AbortError") {
        Alert.alert("Connection Failed", `Request timed out after ${timeoutMs / 1000}s`);
      } else {
        Alert.alert(
          "Connection Failed",
          `${err.message || err}\n\nChecks:\n• Is the backend running and reachable at ${endpoint} ?\n• Is the device on same network as the server? (or port forwarded)\n• If Android + HTTP, enable cleartext or use HTTPS.`
        );
      }
    } finally {
      clearTimeout(timeoutId);
      setLoading(false);
    }
  };

  // Initialize database tables
  const initDatabase = (config) => {
    const db = openDB(`${config.database}.db`);
    
    db.transaction(tx => {
      // Create products table
      tx.executeSql(
        `CREATE TABLE IF NOT EXISTS products (
          id INTEGER PRIMARY KEY,
          pm_maxid INTEGER,
          product TEXT,
          brand TEXT,
          hsnCode TEXT,
          miniqty INTEGER,
          purchasePrice REAL,
          mrpprice REAL,
          gst REAL,
          cess REAL,
          empCom REAL,
          rateType TEXT,
          server_ip TEXT,
          server_db TEXT,
          last_updated DATETIME DEFAULT CURRENT_TIMESTAMP
        );`
      );
      
      // Create product units table
      tx.executeSql(
        `CREATE TABLE IF NOT EXISTS product_units (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          product_id INTEGER,
          uom TEXT,
          salRate REAL,
          purRate REAL,
          stock REAL,
          server_ip TEXT,
          server_db TEXT,
          last_updated DATETIME DEFAULT CURRENT_TIMESTAMP,
          FOREIGN KEY (product_id) REFERENCES products (id)
        );`
      );
      
      // Create sync info table
      tx.executeSql(
        `CREATE TABLE IF NOT EXISTS sync_info (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          server_ip TEXT,
          server_db TEXT,
          last_sync DATETIME,
          sync_type TEXT
        );`
      );

    // Local Customer_Master (lightweight)
     tx.executeSql(
       `CREATE TABLE IF NOT EXISTS Customer_Master (
         id INTEGER PRIMARY KEY AUTOINCREMENT,
         Cus_ID INTEGER,
          Cus_maxid INTEGER,
          Cus_Name TEXT,
          Cus_GSTIN TEXT,
          raw_json TEXT,
          server_ip TEXT,
          server_db TEXT,
          last_updated DATETIME DEFAULT CURRENT_TIMESTAMP
        );`
      );
    });
  };

  // --- Helpers: normalize rows and handle sqlite rows API differences ---
  const rowsToArray = (rows) => {
    // rows may be sqlite Rows object (has item(i)) or a stub with _array
    if (!rows) return [];
    if (Array.isArray(rows._array)) return rows._array;
    if (typeof rows.item === "function" && rows.length) {
      const out = [];
      for (let i = 0; i < rows.length; i++) out.push(rows.item(i));
      return out;
    }
    return [];
  };

  const normalizeProducts = (list = []) => {
    if (!Array.isArray(list)) return [];
    return list.map((d, idx) => ({
      id: d.ID ?? d.id ?? d.id_val ?? idx,
      pm_maxid: d.PM_maxid ?? d.pm_maxid ?? d.pm_maxid ?? null,
      product: (d.Product ?? d.product ?? "").toString(),
      brand: (d.Brand ?? d.brand ?? "")?.toString(),
      hsnCode: d.HsnCode ?? d.hsnCode ?? d.hsn ?? "",
      miniqty: Number(d.Miniqty ?? d.miniqty ?? d.pm_nqty ?? 0) || 0,
      purchasePrice: Number(d.PurchasePrice ?? d.purchasePrice ?? d.pm_purprice ?? 0) || 0,
      mrpprice: Number(d.Mrpprice ?? d.mrpprice ?? d.pm_mrpprice ?? 0) || 0,
      gst: Number(d.Gst ?? d.gst ?? d.pm_GST ?? 0) || 0,
      cess: Number(d.Cess ?? d.cess ?? d.pm_Cess ?? 0) || 0,
      empCom: Number(d.pm_EmpCom ?? d.pm_empCom ?? d.empCom ?? 0) || 0,
      rateType: d.RateType ?? d.rateType ?? d.pm_ratetype ?? "",
      // keep original raw row if needed
      __raw: d,
    }));
  };

  const normalizeUnits = (list = []) => {
    if (!Array.isArray(list)) return [];
    const toNumber = (v) => {
      if (v === null || v === undefined) return 0;
      const n = Number(String(v).replace(/[,₹\s]/g, ""));
      return Number.isFinite(n) ? n : 0;
    };
    const pick = (obj, keys) => {
      for (const k of keys) {
        if (obj && obj[k] !== undefined && obj[k] !== null) return obj[k];
      }
      return undefined;
    };

    return list.map((u, idx) => {
      // server may return productId / uom_proid, UOM/uom_name, SalRate, PurRate, Stock
      const productId = pick(u, ['productId', 'product_id', 'uom_proid', 'prodid', 'ProdId']);
      const uom = pick(u, ['UOM', 'uom_name', 'uom', 'Unit', 'uomName']);
      const salRaw = pick(u, ['SalRate', 'salRate', 'SaleRate', 'uom_wholes', 'STK_SRate', 'Rate', 'rate']);
      const purRaw = pick(u, ['PurRate', 'purRate', 'PurchaseRate', 'STK_PRate', 'purchasePrice']);
      const stockRaw = pick(u, ['Stock', 'stock', 'Qty', 'Quantity']);

      return {
        // keep id fallback for list items coming from sqlite rows
        id: u.id ?? u.ID ?? u.ID_val ?? u.rowid ?? idx,
        productId: productId ?? null,
        uom: (uom ?? ""),
        salRate: toNumber(salRaw),
        purRate: toNumber(purRaw),
        stock: toNumber(stockRaw),
        __raw: u,
      };
    });
  };
  // --- end helpers ---
 
   // Check if we have data and load it
const checkAndLoadData = (config) => {
  const db = openDB(`${config.database}.db`);

  db.transaction(tx => {
    tx.executeSql(
      'SELECT COUNT(*) as count FROM products WHERE server_ip = ? AND server_db = ?',
      [config.ip, config.database],
      (_, { rows }) => {
        const arr = rowsToArray(rows);
        const cnt = (arr[0] && (arr[0].count ?? arr[0].COUNT ?? arr[0].Count)) || 0;
        if (cnt > 0) {
          loadProductsFromLocal(config);
          loadLastSyncTime(config);
        } else {
          fetchProducts(config); // No local data
        }
      },
      (txObj, error) => {
        console.error("Error checking local data:", error);
        fetchProducts(config);
      }
    );
  });
};

// Load products from local SQLite database
const loadProductsFromLocal = (config) => {
  const db = openDB(`${config.database}.db`);

  db.transaction(tx => {
    tx.executeSql(
      'SELECT * FROM products WHERE server_ip = ? AND server_db = ? ORDER BY product',
      [config.ip, config.database],
      (_, { rows }) => {
        const arr = rowsToArray(rows);
        const normalized = normalizeProducts(arr);
        setProducts(normalized);
        setFilteredProducts(normalized);
      },
      (txObj, error) => {
        console.error("Error loading products:", error);
      }
    );
  });
};

// Load last sync time
const loadLastSyncTime = (config) => {
  const db = openDB(`${config.database}.db`);

  db.transaction(tx => {
    tx.executeSql(
      'SELECT last_sync FROM sync_info WHERE server_ip = ? AND server_db = ? ORDER BY id DESC LIMIT 1',
      [config.ip, config.database],
      (_, { rows }) => {
        const arr = rowsToArray(rows);
        if (arr.length > 0) {
          setLastSyncTime(arr[0].last_sync || arr[0].last_sync_date || null);
        }
      },
      (txObj, error) => {
        console.error("Error loading sync time:", error);
      }
    );
  });
};

// Save products to local SQLite database
const saveProductsToLocal = (config, productsData) => {
  const db = openDB(`${config.database}.db`);

  db.transaction(tx => {
    // Clear existing data for this server
    tx.executeSql(
      'DELETE FROM products WHERE server_ip = ? AND server_db = ?',
      [config.ip, config.database]
    );

    // Insert new products (normalized)
    normalizeProducts(productsData).forEach(product => {
      tx.executeSql(
        `INSERT OR REPLACE INTO products 
         (id, pm_maxid, product, brand, hsnCode, miniqty, purchasePrice, mrpprice, gst, cess, empCom, rateType, server_ip, server_db) 
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          product.id, product.pm_maxid, product.product, product.brand,
          product.hsnCode, product.miniqty, product.purchasePrice,
          product.mrpprice, product.gst, product.cess, product.empCom,
          product.rateType, config.ip, config.database
        ]
      );
    });

    // Update sync info
    const now = new Date().toISOString();
    tx.executeSql(
      'INSERT INTO sync_info (server_ip, server_db, last_sync, sync_type) VALUES (?, ?, ?, ?)',
      [config.ip, config.database, now, 'full']
    );

    setLastSyncTime(now);
  });
};

  // Save product units to local SQLite database
 const saveProductUnitsToLocal = (config, productId, units) => {
  if (!Array.isArray(units)) {
    console.warn('saveProductUnitsToLocal: units is not an array');
    return;
  }

  const db = openDB(`${config.database}.db`);
  const normalized = normalizeUnits(units);

  db.transaction(tx => {
    // Only delete units for this specific product
    tx.executeSql(
      'DELETE FROM product_units WHERE  server_ip = ? AND server_db = ?',
      [productId, config.ip, config.database],
      () => console.log(`Deleted existing units for product ${productId}`),
      (_, err) => { console.error('Delete units error:', err); return false; }
    );

    // Insert new units
    normalized.forEach(unit => {
     // const pid = productId; // Use passed productId instead of trying to extract
      tx.executeSql(
        `INSERT INTO product_units (product_id, uom, salRate, purRate, stock, server_ip, server_db) 
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [unit.productId, unit.uom, unit.salRate, unit.purRate, unit.stock, config.ip, config.database],
        undefined,
        (_, err) => {
          console.error('Insert unit error:', err);
          return false;
        }
      );
    });
  });
};

 
   // Save customers to local DB
   const saveCustomersToLocal = (config, customers = []) => {
     const db = openDB(`${config.database}.db`);
     db.transaction(tx => {
       tx.executeSql('DELETE FROM Customer_Master WHERE server_ip = ? AND server_db = ?', [config.ip, config.database]);
       customers.forEach(c => {
         const Cus_ID = c.ID ?? null;
         const Cus_Name = c.Name ?? null;
         const Cus_GSTIN = c.GSTIN ?? null;
         const Cus_maxid = c.Cus_maxid ?? null;
         tx.executeSql(
           `INSERT INTO Customer_Master (Cus_ID, Cus_maxid, Cus_Name, Cus_GSTIN, raw_json, server_ip, server_db) VALUES (?, ?, ?, ?, ?, ?, ?)`,
           [Cus_ID, Cus_maxid, Cus_Name, Cus_GSTIN, JSON.stringify(c), config.ip, config.database]
         );
       });
     });
   };
 
   // Fetch products from server
   const fetchProducts = async (config) => {
     const connectionParams = {
       server: config.ip,
       port: config.port,
       database: config.database,
       useWindowsAuth: config.useWindowsAuth,
       username: config.username,
       password: config.password,
     };

    const controller = new AbortController();
    const timeoutMs = 10000;
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);

    try {
      setLoading(true);

      const response = await fetch(`${Baseurl}/api/common/product`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(connectionParams),
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const text = await response.text();
        try {
          const parsed = JSON.parse(text);
          throw new Error(parsed.message || `Server error ${response.status}`);
        } catch {
          throw new Error(text || `Server responded with status ${response.status}`);
        }
      }

      const data = await response.json();
      // normalize server payload to consistent shape for the UI
      const normalized = normalizeProducts(data);
     // console.log('fetched products', normalized.length);
      setProducts(normalized);
      setFilteredProducts(normalized);
      setError(null);

      // Save to local database
      saveProductsToLocal(config, data);

     // Also attempt to fetch customers (if backend provides)
     try {
        await fetchCustomers(config);
      } catch (e) {
        // ignore customer fetch errors here
      }
    } catch (err) {
      // If network error / timeout, fallback to local DB
      const msg = (err && err.message) || "";
      if (msg.includes("Network") || msg.includes("timed out") || err.name === "AbortError") {
        Alert.alert("Offline Mode", "Could not reach server — using locally stored data.");
        loadProductsFromLocal(config);
      } else {
        setError(err.message || "Failed to fetch products");
      }
    } finally {
      clearTimeout(timeoutId);
      setLoading(false);
      setRefreshing(false);
    }
  };

  // Fetch customers from backend and save locally
  const fetchCustomers = async (config) => {
    try {
      const endpoint = `${Baseurl}/api/common/customer?status=All`;
      const controller = new AbortController();
      const timeoutMs = 8000;
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
      const resp = await fetch(endpoint, { method: "GET", signal: controller.signal });
      clearTimeout(timeoutId);
      if (!resp.ok) {
        const txt = await resp.text();
        throw new Error(txt || `Server ${resp.status}`);
      }
      const data = await resp.json();
      saveCustomersToLocal(config, data);
    } catch (err) {
      console.warn("fetchCustomers failed:", err.message || err);
      // don't surface to user aggressively
    }
  };

  // Manual sync function
  const manualSync = async () => {
    setSyncing(true);
    try {
      await fetchProducts(dbConfig);
      await fetchCustomers(dbConfig);
   //await fetchProductUnits(dbConfig) 
      Alert.alert("Success", "Data synchronized successfully!");
    } catch (err) {
      Alert.alert("Sync Failed", "Could not sync data. Please check your connection.");
    } finally {
      setSyncing(false);
    }
  };

  // Clear local data for current config
  const clearLocalData = () => {
    Alert.alert(
      "Clear Local Data",
      "Are you sure you want to clear all locally stored data for this server?",
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Clear", 
          onPress: () => {
            const db = openDB(`${dbConfig.database}.db`);
            
            db.transaction(tx => {
              tx.executeSql(
                'DELETE FROM products WHERE server_ip = ? AND server_db = ?',
                [dbConfig.ip, dbConfig.database]
              );
              tx.executeSql(
                'DELETE FROM product_units WHERE server_ip = ? AND server_db = ?',
                [dbConfig.ip, dbConfig.database]
              );
              tx.executeSql(
                'DELETE FROM sync_info WHERE server_ip = ? AND server_db = ?',
                [dbConfig.ip, dbConfig.database]
              );
            });
            
            setProducts([]);
            setFilteredProducts([]);
            setLastSyncTime(null);
            Alert.alert("Success", "Local data cleared successfully!");
          }
        }
      ]
    );
  };

  // Fetch units for selected product
  // If forceServer === true, always fetch from server.
  // Otherwise check local DB first and fall back to server when empty.
 const fetchProductUnits = async (product, forceServer = false) => {
  try {
    setSelectedProduct(product);
    const prod_id = product.id;
    const prod_alt = product.pm_maxid ?? product.PM_maxid ?? -1;
    
    const db = openDB(`${dbConfig.database}.db`);

    // First try to get from local DB unless forceServer is true
    if (!forceServer) {
      try {
        const localUnits = await new Promise((resolve, reject) => {
          db.transaction(tx => {
            tx.executeSql(
              `SELECT * FROM product_units 
               WHERE (product_id = ? OR product_id = ?) 
               AND server_ip = ? AND server_db = ?`,
              [prod_id, prod_alt, dbConfig.ip, dbConfig.database],
              (_, { rows }) => {
                const arr = rowsToArray(rows);
                console.log('Found local units:', arr.length);
                resolve(arr);
              },
              (_, error) => {
                console.error('Local DB error:', error);
                reject(error);
              }
            );
          });
        });

        if (localUnits && localUnits.length > 0) {
          console.log('Using cached units');
          setProductUnits(normalizeUnits(localUnits));
          setShowUnits(true);
          return;
        }
      } catch (err) {
        console.warn('Error reading local units:', err);
      }
    }

    // If we get here, either forceServer=true or no local data found
    console.log('Fetching units from server...');
    const response = await fetch(
      `${Baseurl}/api/common/productunitall/`,
      { 
        method: 'GET',
        headers: { 'Content-Type': 'application/json' }
      }
    );

    if (!response.ok) {
      throw new Error(`Server returned ${response.status}`);
    }

    const data = await response.json();
    if (!Array.isArray(data)) {
      throw new Error('Server did not return an array');
    }

    const normalizedUnits = normalizeUnits(data);
    setProductUnits(normalizedUnits);
    setShowUnits(true);

    // Save to local DB
    saveProductUnitsToLocal(dbConfig, prod_id, data);
    
  } catch (err) {
    console.error('Error in fetchProductUnits:', err);
    setError(err.message || 'Failed to fetch product units');
  }
};



  // Filter products based on search query
  useEffect(() => {
    if (searchQuery.trim() === "") {
      setFilteredProducts(products);
    } else {
      const filtered = products.filter((product) =>
        product.product.toLowerCase().includes(searchQuery.toLowerCase()) ||
        product.brand.toLowerCase().includes(searchQuery.toLowerCase()) ||
        product.hsnCode.toLowerCase().includes(searchQuery.toLowerCase())
      );
      setFilteredProducts(filtered);
    }
  }, [searchQuery, products]);

  // Sort products based on selected option
  useEffect(() => {
    let sortedProducts = [...filteredProducts];
    
    switch (sortOption) {
      case "name":
        sortedProducts.sort((a, b) => a.product.localeCompare(b.product));
        break;
      case "brand":
        sortedProducts.sort((a, b) => a.brand.localeCompare(b.brand));
        break;
      case "price":
        sortedProducts.sort((a, b) => a.mrpprice - b.mrpprice);
        break;
      default:
        break;
    }
    
    setFilteredProducts(sortedProducts);
  }, [sortOption]);

  // Render product item
   const renderProductItem = ({ item }) => {
    // item is normalized by normalizeProducts when setProducts is called
    if (!item) return null;
    const name = item.product ?? item.Product ?? "";
    const brand = item.brand ?? item.Brand ?? "";
    const hsn = item.hsnCode ?? item.HsnCode ?? "";
    const mrp = typeof item.mrpprice !== "undefined" ? item.mrpprice : (item.Mrpprice ?? 0);
    return (
      <TouchableOpacity
        style={styles.productItem}
        onPress={() => fetchProductUnits(item, syncing)} // if a sync is running, force server fetch
      >
        <View style={styles.productInfo}>
          <Text style={styles.productName}>{name}</Text>
          <Text style={styles.productBrand}>{brand}</Text>
          <Text style={styles.productHSN}>HSN: {hsn}</Text>
        </View>
        <View style={styles.productPrice}>
          <Text style={styles.priceText}>₹{mrp}</Text>
          <Ionicons name="chevron-forward" size={20} color="#6b7280" />
        </View>
      </TouchableOpacity>
    );
  };

  // Render units modal
  const renderUnitsModal = () => (
    <Modal visible={showUnits} transparent animationType="slide">
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>
              {selectedProduct?.product} - Units
            </Text>
            <TouchableOpacity
              onPress={() => setShowUnits(false)}
              style={styles.closeIcon}
            >
              <Ionicons name="close" size={24} color="#6b7280" />
            </TouchableOpacity>
          </View>

          {productUnits.length > 0 ? (
            <FlatList
              data={productUnits}
              keyExtractor={(item, idx) => String(item?.id ?? item?.ID ?? idx)}
              renderItem={({ item }) => {
                // ensure numeric values display nicely
                const sale = item.salRate ?? item.SalRate ?? item.rate ?? 0;
                const stock = item.stock ?? item.Stock ?? 0;
                return (
                  <View style={styles.unitItem}>
                    <Text style={styles.unitText}>{item.uom ?? "—"}</Text>
                    <View style={styles.unitDetails}>
                      <Text style={styles.unitPrice}>Sale: ₹{Number(sale).toLocaleString()}</Text>
                      <Text style={styles.unitStock}>Stock: {Number(stock).toLocaleString()}</Text>
                    </View>
                  </View>
                );
              }}
            />
          ) : (
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyText}>No units available</Text>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );

  // Render sort options modal (backdrop separated so inner buttons are clickable)
  const renderSortModal = () => (
    <Modal visible={showSortOptions} transparent animationType="fade">
      <View style={styles.sortModalWrapper}>
        {/* backdrop closes modal */}
        <TouchableOpacity style={styles.sortBackdrop} activeOpacity={1} onPress={() => setShowSortOptions(false)} />

        {/* panel with options (clickable) */}
        <View style={styles.sortPanel}>
          <View style={styles.sortHeader}>
            <Text style={styles.sortTitle}>Sort by:</Text>
            <TouchableOpacity
              style={styles.configButtonInline}
              onPress={() => {
                setShowSortOptions(false);
                setShowConfigModal(true);
              }}
            >
              <Ionicons name="server" size={16} color="#3b82f6" />
              <Text style={styles.configButtonText}> Open Database Config</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[styles.sortOption, sortOption === "name" && styles.sortOptionActive]}
            onPress={() => { setSortOption("name"); setShowSortOptions(false); }}
          >
            <Text style={styles.sortOptionText}>Name (A-Z)</Text>
            {sortOption === "name" && <Ionicons name="checkmark" size={18} color="#3b82f6" />}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.sortOption, sortOption === "brand" && styles.sortOptionActive]}
            onPress={() => { setSortOption("brand"); setShowSortOptions(false); }}
          >
            <Text style={styles.sortOptionText}>Brand</Text>
            {sortOption === "brand" && <Ionicons name="checkmark" size={18} color="#3b82f6" />}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.sortOption, sortOption === "price" && styles.sortOptionActive]}
            onPress={() => { setSortOption("price"); setShowSortOptions(false); }}
          >
            <Text style={styles.sortOptionText}>Price</Text>
            {sortOption === "price" && <Ionicons name="checkmark" size={18} color="#3b82f6" />}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

  // Render database configuration modal
  const renderConfigModal = () => (
    <Modal visible={showConfigModal} transparent animationType="slide">
      <KeyboardAvoidingView 
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.modalOverlay}
      >
        <View style={styles.modalCard}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Database Configuration</Text>
            <TouchableOpacity
              onPress={() => setShowConfigModal(false)}
              style={styles.closeIcon}
            >
              <Ionicons name="close" size={24} color="#6b7280" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.configContainer}>
            <View style={styles.configInputGroup}>
              <Text style={styles.configLabel}>Server IP Address</Text>
              <TextInput
                style={[styles.configInput, configErrors.ip && styles.inputError]}
                value={tempConfig.ip}
                onChangeText={(text) => setTempConfig({...tempConfig, ip: text})}
                placeholder="Enter server IP (e.g., 192.168.1.100)"
                keyboardType="numbers-and-punctuation"
                autoCapitalize="none"
                autoCorrect={false}
              />
              {configErrors.ip && <Text style={styles.errorText}>{configErrors.ip}</Text>}
            </View>

            <View style={styles.configInputGroup}>
              <Text style={styles.configLabel}>Port Number</Text>
              <TextInput
                style={[styles.configInput, configErrors.port && styles.inputError]}
                value={tempConfig.port ? String(tempConfig.port) : ""}

                onChangeText={(text) => setTempConfig({...tempConfig, port: parseInt(text) || 0})}
                placeholder="Enter port (e.g., 1433)"
                keyboardType="numeric"
              />
              {configErrors.port && <Text style={styles.errorText}>{configErrors.port}</Text>}
            </View>

            <View style={styles.configInputGroup}>
              <Text style={styles.configLabel}>Database Name</Text>
              <TextInput
                style={[styles.configInput, configErrors.database && styles.inputError]}
                value={tempConfig.database}
                onChangeText={(text) => setTempConfig({...tempConfig, database: text})}
                placeholder="Enter database name"
                autoCapitalize="none"
                autoCorrect={false}
              />
              {configErrors.database && <Text style={styles.errorText}>{configErrors.database}</Text>}
            </View>
            
            {/* Authentication Section */}
            <View style={styles.authSection}>
              <Text style={styles.sectionTitle}>Authentication</Text>
              
              <View style={styles.toggleContainer}>
                <Text style={styles.toggleLabel}>Windows Authentication</Text>
                <Switch
                  value={tempConfig.useWindowsAuth}
                  onValueChange={(value) => setTempConfig({...tempConfig, useWindowsAuth: value})}
                  trackColor={{ false: "#767577", true: "#81b0ff" }}
                  thumbColor={tempConfig.useWindowsAuth ? "#3b82f6" : "#f4f3f4"}
                />
              </View>
              
              {!tempConfig.useWindowsAuth && (
                <>
                  <View style={styles.configInputGroup}>
                    <Text style={styles.configLabel}>Username</Text>
                    <TextInput
                      style={[styles.configInput, configErrors.username && styles.inputError]}
                      value={tempConfig.username}
                      onChangeText={(text) => setTempConfig({...tempConfig, username: text})}
                      placeholder="Enter database username"
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                    {configErrors.username && <Text style={styles.errorText}>{configErrors.username}</Text>}
                  </View>

                  <View style={styles.configInputGroup}>
                    <Text style={styles.configLabel}>Password</Text>
                    <TextInput
                      style={[styles.configInput, configErrors.password && styles.inputError]}
                      value={tempConfig.password}
                      onChangeText={(text) => setTempConfig({...tempConfig, password: text})}
                      placeholder="Enter database password"
                      secureTextEntry={true}
                      autoCapitalize="none"
                      autoCorrect={false}
                    />
                    {configErrors.password && <Text style={styles.errorText}>{configErrors.password}</Text>}
                  </View>
                </>
              )}
            </View>
            
            <TouchableOpacity
              style={styles.testButton}
              onPress={() => testConnection(tempConfig)}
              disabled={loading}
            >
              <Text style={styles.testButtonText}>
                {loading ? "Testing..." : "Test Connection"}
              </Text>
            </TouchableOpacity>
          </ScrollView>

          <View style={styles.configButtons}>
            <TouchableOpacity
              style={[styles.configButton, styles.cancelButton]}
              onPress={() => {
                setShowConfigModal(false);
                setConfigErrors({});
              }}
            >
              <Text style={styles.configButtonText}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.configButton, styles.saveButton]}
              onPress={() => saveDbConfig(tempConfig)}
            >
              <Text style={styles.configButtonText}>Save</Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Product Master</Text>
          <Text style={styles.subtitle}>Inventory Management</Text>
        </View>
        <View style={styles.headerActions}>
          <TouchableOpacity
            style={styles.configButton}
            onPress={() => setShowConfigModal(true)}
          >
            <Ionicons name="server" size={24} color="#3b82f6" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.syncButton}
            onPress={manualSync}
            disabled={syncing}
          >
            <Ionicons
              name="sync"
              size={24}
              color={syncing ? "#9ca3af" : "#3b82f6"}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.refreshIcon}
            onPress={() => fetchProducts(dbConfig)}
            disabled={refreshing}
          >
            <Ionicons
              name="refresh"
              size={24}
              color={refreshing ? "#9ca3af" : "#3b82f6"}
            />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.clearIcon}
            onPress={clearLocalData}
          >
            <Ionicons
              name="trash-outline"
              size={24}
              color="#ef4444"
            />
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.dbInfo}>
        <Text style={styles.dbInfoText}>
          Connected to: {dbConfig.ip}:{dbConfig.port} ({dbConfig.database})
        </Text>
        <Text style={styles.dbAuthInfo}>
          Authentication: {dbConfig.useWindowsAuth ? "Windows" : "SQL Server"}
        </Text>
      </View>

      {lastSyncTime && (
        <View style={styles.syncInfo}>
          <Text style={styles.syncText}>
            Last synced: {new Date(lastSyncTime).toLocaleString()}
          </Text>
        </View>
      )}

      <View style={styles.searchContainer}>
        <View style={styles.searchInputContainer}>
          <Ionicons
            name="search"
            size={20}
            color="#6b7280"
            style={styles.searchIcon}
          />
          <TextInput
            style={styles.searchInput}
            placeholder="Search products..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            onFocus={() => setIsSearchFocused(true)}
            onBlur={() => setIsSearchFocused(false)}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity
              onPress={() => setSearchQuery("")}
              style={styles.clearSearchButton}
            >
              <Ionicons name="close-circle" size={20} color="#6b7280" />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity
          style={styles.sortButton}
          onPress={() => setShowSortOptions(true)}
        >
          <Ionicons name="filter" size={24} color="#3b82f6" />
        </TouchableOpacity>
      </View>

      {loading && !refreshing ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3b82f6" />
          <Text style={styles.loadingText}>Loading products...</Text>
        </View>
      ) : error ? (
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={48} color="#ef4444" />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => fetchProducts(dbConfig)}
          >
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : filteredProducts.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="cube-outline" size={48} color="#9ca3af" />
          <Text style={styles.emptyText}>No products found</Text>
          <Text style={styles.emptySubText}>
            {searchQuery ? "Try a different search term" : "Pull to refresh or check your connection"}
          </Text>
        </View>
      ) : (
        <FlatList
          data={filteredProducts}
          keyExtractor={(item, index) => String(item?.id ?? item?.ID ?? index)}
          renderItem={renderProductItem}
           refreshControl={
             <RefreshControl
               refreshing={refreshing}
               onRefresh={() => {
                 setRefreshing(true);
                 fetchProducts(dbConfig);
               }}
               colors={["#3b82f6"]}
             />
           }
           contentContainerStyle={styles.listContainer}
         />
       )}
 
       {renderUnitsModal()}
       {renderSortModal()}
       {renderConfigModal()}
     </SafeAreaView>
   );
 }
 
 const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f8fafc",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    backgroundColor: "white",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
    zIndex: 50,
    elevation: 8,
  },
  subtitle: {
    fontSize: 12,
    color: "#64748b",
    marginTop: 2,
  },
  title: {
    fontSize: 20,
    fontWeight: "bold",
    color: "#1e293b",
  },
  headerActions: {
    flexDirection: "row",
    alignItems: "center",
  },
  // sort modal replacements
  sortModalWrapper: { flex: 1, justifyContent: "flex-start" },
  sortBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.25)" },
  sortPanel: {
    backgroundColor: "#fff",
    padding: 14,
    borderTopLeftRadius: 12,
    borderTopRightRadius: 12,
    elevation: 10,
    zIndex: 1000,
  },
  sortHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 },
  sortOptionActive: { backgroundColor: "#f1f7ff" },
  configButtonInline: { flexDirection: "row", alignItems: "center" },
  configButtonText: { color: "#3b82f6", fontWeight: "700" },
  dbInfo: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: "#e0f2fe",
  },
  dbInfoText: {
    fontSize: 12,
    color: "#0369a1",
    fontWeight: "500",
  },
  dbAuthInfo: {
    fontSize: 11,
    color: "#0284c7",
    marginTop: 2,
  },
  syncInfo: {
    paddingHorizontal: 16,
    paddingVertical: 4,
    backgroundColor: "#f0fdf4",
  },
  syncText: {
    fontSize: 12,
    color: "#15803d",
  },
  searchContainer: {
    flexDirection: "row",
    padding: 16,
    backgroundColor: "white",
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
    alignItems: "center",
  },
  searchInputContainer: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f1f5f9",
    borderRadius: 8,
    paddingHorizontal: 12,
    marginRight: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    height: 40,
    fontSize: 16,
  },
  clearSearchButton: {
    padding: 4,
  },
  sortButton: {
    padding: 8,
  },
  listContainer: {
    paddingBottom: 16,
  },
  productItem: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    backgroundColor: "white",
    marginHorizontal: 16,
    marginTop: 16,
    borderRadius: 8,
    shadowColor: "#000",
    shadowOffset: {
      width: 0,
      height: 1,
    },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  productInfo: {
    flex: 1,
  },
  productName: {
    fontSize: 16,
    fontWeight: "600",
    color: "#1e293b",
    marginBottom: 4,
  },
  productBrand: {
    fontSize: 14,
    color: "#64748b",
    marginBottom: 2,
  },
  productHSN: {
    fontSize: 12,
    color: "#94a3b8",
  },
  productPrice: {
    alignItems: "flex-end",
  },
  priceText: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1e293b",
    marginBottom: 4,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalCard: {
    width: "90%",
    maxWidth: 400,
    backgroundColor: "white",
    borderRadius: 12,
    padding: 16,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#1e293b",
  },
  closeIcon: {
    padding: 8,
  },
  unitItem: {
    padding: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  unitText: {
    fontSize: 16,
    fontWeight: "500",
    color: "#1e293b",
  },
  unitDetails: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 4,
  },
  unitPrice: {
    fontSize: 14,
    color: "#4ade80",
  },
  unitStock: {
    fontSize: 14,
    color: "#ef4444",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  emptyText: {
    fontSize: 16,
    color: "#6b7280",
    marginBottom: 8,
  },
  emptySubText: {
    fontSize: 14,
    color: "#9ca3af",
    textAlign: "center",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  loadingText: {
    fontSize: 16,
    color: "#6b7280",
    marginTop: 8,
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  errorText: {
    fontSize: 16,
    color: "#ef4444",
    marginTop: 8,
    textAlign: "center",
  },
  retryButton: {
    marginTop: 12,
    paddingVertical: 8,
    paddingHorizontal: 16,
    backgroundColor: "#3b82f6",
    borderRadius: 8,
  },
  retryButtonText: {
    fontSize: 16,
    color: "white",
    fontWeight: "500",
  },
  configContainer: {
    marginTop: 8,
  },
  configInputGroup: {
    marginBottom: 16,
  },
  configLabel: {
    fontSize: 14,
    color: "#374151",
    marginBottom: 8,
  },
  configInput: {
    height: 40,
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 8,
    paddingHorizontal: 12,
    fontSize: 16,
    color: "#111827",
  },
  inputError: {
    borderColor: "#ef4444",
  },
  errorText: {
    fontSize: 12,
    color: "#ef4444",
    marginTop: 4,
  },
  authSection: {
    marginTop: 16,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "500",
    color: "#1e293b",
    marginBottom: 12,
  },
  toggleContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 16,
  },
  toggleLabel: {
    flex: 1,
    fontSize: 14,
    color: "#374151",
  },
  testButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    backgroundColor: "#3b82f6",
    borderRadius: 8,
    alignItems: "center",
  },
  testButtonText: {
    fontSize: 16,
    color: "white",
    fontWeight: "500",
  },
  configButtons: {
    flexDirection: "row",
    justifyContent: "flex-end",
    marginTop: 8,
  },
  configButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    alignItems: "center",
    marginLeft: 8,
  },
  cancelButton: {
    backgroundColor: "#f3f4f6",
  },
  saveButton: {
    backgroundColor: "#3b82f6",
  },
  sortOption: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  sortOptionText: {
    fontSize: 16,
    color: "#1e293b",
  },
  sortTitle: {
    fontSize: 16,
    fontWeight: "500",
    color: "#1e293b",
  },
  configButtonText: {
    color: "#3b82f6",
    fontWeight: "700",
  },
  closeIcon: {
    padding: 8,
  },
});