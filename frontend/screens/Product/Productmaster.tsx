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
  Animated,
  Easing,
} from "react-native";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { Baseurl, port } from "../../commonData";

const { width } = Dimensions.get("window");

export default function ProductMaster() {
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
  const [sortOption, setSortOption] = useState("name"); // 'name', 'id', 'stock'
  const [showSortOptions, setShowSortOptions] = useState(false);
  
  const searchAnim = new Animated.Value(0);

  // Fetch products
  const fetchProducts = async () => {
    try {
      setLoading(true);
      const response = await fetch(
        `${Baseurl}/api/common/product`
      );
      if (!response.ok) throw new Error("Failed to fetch products");
      const data = await response.json();
      setProducts(data);
      setFilteredProducts(data);
      setError(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  // Filter products based on search query
  useEffect(() => {
    if (searchQuery.trim() === "") {
      setFilteredProducts(products);
    } else {
      const filtered = products.filter(product =>
        product.Product.toLowerCase().includes(searchQuery.toLowerCase()) ||
        product.ID.toString().includes(searchQuery)
      );
      setFilteredProducts(filtered);
    }
  }, [searchQuery, products]);

  // Sort products based on selected option
  useEffect(() => {
    const sorted = [...filteredProducts];
    switch (sortOption) {
      case 'name':
        sorted.sort((a, b) => a.Product.localeCompare(b.Product));
        break;
      case 'id':
        sorted.sort((a, b) => a.ID - b.ID);
        break;
      case 'id-desc':
        sorted.sort((a, b) => b.ID - a.ID);
        break;
      default:
        break;
    }
    setFilteredProducts(sorted);
  }, [sortOption]);

  // Animate search bar on focus
  useEffect(() => {
    Animated.timing(searchAnim, {
      toValue: isSearchFocused ? 1 : 0,
      duration: 300,
      easing: Easing.ease,
      useNativeDriver: false,
    }).start();
  }, [isSearchFocused]);

  const searchWidth = searchAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['80%', '70%'],
  });

  // Pull to refresh function
  const onRefresh = React.useCallback(() => {
    setRefreshing(true);
    fetchProducts();
  }, []);

  // Fetch units for selected product
  const fetchProductUnits = async (product) => {
    try {
      setSelectedProduct(product);
      let prod_id = product.ID;
      if (prod_id == null || prod_id == undefined) {
        prod_id = 0;
      }
      const response = await fetch(
        `${Baseurl}/api/common/productunit?accid=1&prod_id=${prod_id}`
      );
      if (!response.ok) throw new Error("Failed to fetch product units");
      const data = await response.json();
      setProductUnits(data);
      setShowUnits(true);
    } catch (err) {
      console.error(err);
      setError(err.message);
    }
  };

  const clearSearch = () => {
    setSearchQuery("");
    setFilteredProducts(products);
  };

  const renderProductItem = ({ item, index }) => (
    <TouchableOpacity
      style={[
        styles.productCard,
        index % 2 === 0 ? styles.cardEven : styles.cardOdd,
      ]}
      onPress={() => fetchProductUnits(item)}
    >
      <View style={styles.productInfo}>
        <Text style={styles.productId}>#{item.ID}</Text>
        <Text style={styles.productName} numberOfLines={1}>
          {item.Product}
        </Text>
      </View>
      <View style={styles.arrowContainer}>
        <Ionicons name="chevron-forward" size={20} color="#6b7280" />
      </View>
    </TouchableOpacity>
  );

  const renderEmptyState = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="cube-outline" size={64} color="#d1d5db" />
      <Text style={styles.emptyText}>No products found</Text>
      <TouchableOpacity style={styles.refreshButton} onPress={onRefresh}>
        <Ionicons name="refresh" size={20} color="white" />
        <Text style={styles.refreshButtonText}>Refresh</Text>
      </TouchableOpacity>
    </View>
  );

  const renderSearchEmptyState = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="search" size={64} color="#d1d5db" />
      <Text style={styles.emptyText}>No products match your search</Text>
      <TouchableOpacity style={styles.refreshButton} onPress={clearSearch}>
        <Text style={styles.refreshButtonText}>Clear Search</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Product Master</Text>
        <TouchableOpacity
          style={styles.refreshIcon}
          onPress={onRefresh}
          disabled={refreshing}
        >
          <Ionicons
            name="refresh"
            size={24}
            color={refreshing ? "#9ca3af" : "#3b82f6"}
          />
        </TouchableOpacity>
      </View>

      {/* Search and Filter Section */}
      <View style={styles.searchContainer}>
        <Animated.View style={[styles.searchInputContainer, { width: searchWidth }]}>
          <Ionicons name="search" size={20} color="#6b7280" style={styles.searchIcon} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search products by name or ID..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            onFocus={() => setIsSearchFocused(true)}
            onBlur={() => setIsSearchFocused(false)}
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={clearSearch} style={styles.clearButton}>
              <Ionicons name="close-circle" size={20} color="#6b7280" />
            </TouchableOpacity>
          )}
        </Animated.View>

        <TouchableOpacity 
          style={styles.filterButton}
          onPress={() => setShowSortOptions(!showSortOptions)}
        >
          <Ionicons name="filter" size={24} color="#3b82f6" />
        </TouchableOpacity>
      </View>

      {/* Sort Options Modal */}
      {showSortOptions && (
        <View style={styles.sortOptionsContainer}>
          <Text style={styles.sortTitle}>Sort by:</Text>
          <TouchableOpacity 
            style={[styles.sortOption, sortOption === 'name' && styles.sortOptionActive]}
            onPress={() => {
              setSortOption('name');
              setShowSortOptions(false);
            }}
          >
            <Text style={[styles.sortOptionText, sortOption === 'name' && styles.sortOptionTextActive]}>
              Name (A-Z)
            </Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.sortOption, sortOption === 'id' && styles.sortOptionActive]}
            onPress={() => {
              setSortOption('id');
              setShowSortOptions(false);
            }}
          >
            <Text style={[styles.sortOptionText, sortOption === 'id' && styles.sortOptionTextActive]}>
              ID (Low to High)
            </Text>
          </TouchableOpacity>
          <TouchableOpacity 
            style={[styles.sortOption, sortOption === 'id-desc' && styles.sortOptionActive]}
            onPress={() => {
              setSortOption('id-desc');
              setShowSortOptions(false);
            }}
          >
            <Text style={[styles.sortOptionText, sortOption === 'id-desc' && styles.sortOptionTextActive]}>
              ID (High to Low)
            </Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Search Results Info */}
      {searchQuery.length > 0 && (
        <View style={styles.resultsInfo}>
          <Text style={styles.resultsText}>
            {filteredProducts.length} product{filteredProducts.length !== 1 ? 's' : ''} found
          </Text>
          <TouchableOpacity onPress={clearSearch}>
            <Text style={styles.clearResultsText}>Clear</Text>
          </TouchableOpacity>
        </View>
      )}

      {loading && !refreshing && (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#3b82f6" />
          <Text style={styles.loadingText}>Loading products...</Text>
        </View>
      )}

      {error && (
        <View style={styles.errorContainer}>
          <Ionicons name="alert-circle" size={32} color="#ef4444" />
          <Text style={styles.errorText}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={fetchProducts}>
            <Text style={styles.retryButtonText}>Try Again</Text>
          </TouchableOpacity>
        </View>
      )}

      {!loading && !error && filteredProducts.length === 0 && searchQuery.length === 0 && renderEmptyState()}
      {!loading && !error && filteredProducts.length === 0 && searchQuery.length > 0 && renderSearchEmptyState()}

      {!loading && !error && filteredProducts.length > 0 && (
        <FlatList
          data={filteredProducts}
          keyExtractor={(item) => item.ID.toString()}
          renderItem={renderProductItem}
          contentContainerStyle={styles.listContainer}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Modal for Units */}
      <Modal visible={showUnits} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {selectedProduct?.Product || "Product"} Units
              </Text>
              <TouchableOpacity
                onPress={() => setShowUnits(false)}
                style={styles.closeIcon}
              >
                <Ionicons name="close" size={24} color="#6b7280" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.unitsContainer}>
              {productUnits.length === 0 ? (
                <Text style={styles.noUnitsText}>No units available</Text>
              ) : (
                productUnits.map((unit, index) => (
                  <View
                    key={index}
                    style={[
                      styles.unitCard,
                      index % 2 === 0 ? styles.unitCardEven : styles.unitCardOdd,
                    ]}
                  >
                    <View style={styles.unitRow}>
                      <View style={styles.unitInfo}>
                        <Text style={styles.unitUOM}>{unit.UOM}</Text>
                        <Text style={styles.unitStock}>
                          Stock: {unit.Stock || 0}
                        </Text>
                      </View>
                      <View style={styles.unitRates}>
                        <Text style={styles.unitRate}>₹{unit.SalRate}</Text>
                        {unit.PurRate && (
                          <Text style={styles.unitPurchaseRate}>
                            Purchase: ₹{unit.PurRate}
                          </Text>
                        )}
                      </View>
                    </View>
                  </View>
                ))
              )}
            </ScrollView>

            <TouchableOpacity
              style={styles.closeButton}
              onPress={() => setShowUnits(false)}
            >
              <Text style={styles.closeButtonText}>Close</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f9fafb",
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "white",
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    color: "#111827",
  },
  refreshIcon: {
    padding: 4,
  },
  // Search and Filter Styles
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    padding: 16,
    backgroundColor: "white",
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
  },
  searchInputContainer: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f3f4f6",
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    marginRight: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: "#111827",
  },
  clearButton: {
    padding: 4,
  },
  filterButton: {
    padding: 8,
    backgroundColor: "#f3f4f6",
    borderRadius: 10,
  },
  // Sort Options
  sortOptionsContainer: {
    backgroundColor: "white",
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
  },
  sortTitle: {
    fontSize: 16,
    fontWeight: "600",
    color: "#374151",
    marginBottom: 12,
  },
  sortOption: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    marginBottom: 8,
  },
  sortOptionActive: {
    backgroundColor: "#3b82f6",
  },
  sortOptionText: {
    fontSize: 16,
    color: "#374151",
  },
  sortOptionTextActive: {
    color: "white",
    fontWeight: "600",
  },
  // Results Info
  resultsInfo: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: "#f1f5f9",
  },
  resultsText: {
    fontSize: 14,
    color: "#64748b",
    fontWeight: "500",
  },
  clearResultsText: {
    fontSize: 14,
    color: "#3b82f6",
    fontWeight: "600",
  },
  // Rest of the styles remain the same
  listContainer: {
    padding: 16,
  },
  productCard: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 16,
    marginBottom: 12,
    borderRadius: 12,
    backgroundColor: "white",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  cardEven: {
    backgroundColor: "#ffffff",
  },
  cardOdd: {
    backgroundColor: "#f8fafc",
  },
  productInfo: {
    flex: 1,
  },
  productId: {
    fontSize: 12,
    fontWeight: "600",
    color: "#6b7280",
    marginBottom: 4,
  },
  productName: {
    fontSize: 16,
    fontWeight: "500",
    color: "#111827",
  },
  arrowContainer: {
    marginLeft: 8,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    marginTop: 12,
    fontSize: 16,
    color: "#6b7280",
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  errorText: {
    marginTop: 12,
    fontSize: 16,
    color: "#ef4444",
    textAlign: "center",
  },
  retryButton: {
    marginTop: 16,
    backgroundColor: "#3b82f6",
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryButtonText: {
    color: "white",
    fontWeight: "600",
  },
  emptyContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  emptyText: {
    marginTop: 12,
    fontSize: 18,
    color: "#6b7280",
    marginBottom: 20,
  },
  refreshButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#3b82f6",
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  refreshButtonText: {
    color: "white",
    fontWeight: "600",
    marginLeft: 8,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    justifyContent: "center",
    alignItems: "center",
  },
  modalCard: {
    backgroundColor: "white",
    borderRadius: 16,
    width: width * 0.9,
    maxHeight: "80%",
    overflow: "hidden",
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: "#e5e7eb",
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#111827",
  },
  closeIcon: {
    padding: 4,
  },
  unitsContainer: {
    maxHeight: 400,
    padding: 16,
  },
  noUnitsText: {
    textAlign: "center",
    color: "#6b7280",
    fontSize: 16,
    padding: 20,
  },
  unitCard: {
    padding: 16,
    marginBottom: 12,
    borderRadius: 12,
  },
  unitCardEven: {
    backgroundColor: "#f8fafc",
  },
  unitCardOdd: {
    backgroundColor: "#ffffff",
  },
  unitRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  unitInfo: {
    flex: 1,
  },
  unitUOM: {
    fontSize: 16,
    fontWeight: "600",
    color: "#111827",
    marginBottom: 4,
  },
  unitStock: {
    fontSize: 14,
    color: "#6b7280",
  },
  unitRates: {
    alignItems: "flex-end",
  },
  unitRate: {
    fontSize: 16,
    fontWeight: "700",
    color: "#059669",
    marginBottom: 4,
  },
  unitPurchaseRate: {
    fontSize: 12,
    color: "#6b7280",
  },
  closeButton: {
    backgroundColor: "#3b82f6",
    padding: 16,
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: "#e5e7eb",
  },
  closeButtonText: {
    color: "white",
    fontWeight: "600",
    fontSize: 16,
  },
});