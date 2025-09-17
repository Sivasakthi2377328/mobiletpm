import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  Dimensions,
  ScrollView,
  Animated,
  Easing,
  RefreshControl,
  StatusBar,
  Modal,
  Platform,
} from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { Baseurl, port } from "../commonData";

const { width, height } = Dimensions.get("window");
const isSmallScreen = width < 375;
const isTablet = width >= 768;

// Responsive sizing
const responsive = {
  small: isSmallScreen ? 12 : 14,
  medium: isSmallScreen ? 14 : 16,
  large: isSmallScreen ? 18 : 20,
  xlarge: isSmallScreen ? 24 : 28,
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
  },
  card: {
    width: isTablet ? (width - 64) / 3 : (width - 48) / 2,
    height: isTablet ? 140 : 120,
  }
};

// Professional color templates
const templates = {
  professional: {
    name: "Professional",
    primary: "#111827",
    secondary: "#1F2937",
    accent: "#6366F1",
    text: "#F9FAFB",
    textSecondary: "#9CA3AF",
    card: "#1F2937",
    border: "#374151",
    positive: "#10B981",
    negative: "#EF4444",
    gradient: ["#4F46E5", "#3730A3"],
    chartColors: ["#6366F1", "#8B5CF6", "#10B981", "#F59E0B"],
  },
  light: {
    name: "Light",
    primary: "#FFFFFF",
    secondary: "#F8FAFC",
    accent: "#2563EB",
    text: "#0F172A",
    textSecondary: "#64748B",
    card: "#FFFFFF",
    border: "#E2E8F0",
    positive: "#059669",
    negative: "#DC2626",
    gradient: ["#3B82F6", "#2563EB"],
    chartColors: ["#3B82F6", "#60A5FA", "#10B981", "#F59E0B"],
  },
  dark: {
    name: "Dark",
    primary: "#0F172A",
    secondary: "#1E293B",
    accent: "#818CF8",
    text: "#F1F5F9",
    textSecondary: "#94A3B8",
    card: "#1E293B",
    border: "#334155",
    positive: "#34D399",
    negative: "#F87171",
    gradient: ["#1E40AF", "#1E3A8A"],
    chartColors: ["#818CF8", "#A78BFA", "#34D399", "#FBBF24"],
  }
};

const dashboardItems = [
  { title: "Sync", icon: "sync", iconType: "MaterialCommunityIcons", route: "ProductMasterwithoutnet", enable: true, gradient: ["#3B82F6", "#2563EB"] },
  { title: "Sales", icon: "point-of-sale", iconType: "MaterialCommunityIcons", route: "Sales", enable: false, gradient: ["#6366F1", "#4F46E5"] },
  { title: "Purchase", icon: "cart", iconType: "Ionicons", route: "Purchase", gradient: ["#10B981", "#059669"], enable: false },
  { title: "Inventory", icon: "warehouse", iconType: "MaterialCommunityIcons", route: "ProductMaster", enable: true, gradient: ["#F59E0B", "#D97706"] },
  { title: "Reports", icon: "file-chart", iconType: "MaterialCommunityIcons", route: "Reports", enable: false, gradient: ["#EF4444", "#DC2626"] },
  { title: "Customers", icon: "account-group", iconType: "MaterialCommunityIcons", route: "Customers", enable: false, gradient: ["#8B5CF6", "#7C3AED"] },
  { title: "Receipts", icon: "receipt", iconType: "MaterialCommunityIcons", route: "ReceiptEntry", enable: true, gradient: ["#EC4899", "#DB2777"] },
  { title: "Expenses", icon: "cash-remove", iconType: "MaterialCommunityIcons", route: "Expenses", enable: true, gradient: ["#06B6D4", "#0891B2"] },
  { title: "Settings", icon: "cog", iconType: "MaterialCommunityIcons", route: "Settings", enable: true, gradient: ["#64748B", "#475569"] },
];

export default function DashboardScreen() {
  const navigation = useNavigation();
  const [refreshing, setRefreshing] = useState(false);
  const [activeTemplate, setActiveTemplate] = useState("professional");
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const template = templates[activeTemplate];

  const [totalCustomerCount, setTotalCustomerCount] = useState(0);
  const [totalProductCount, setTotalProductCount] = useState(0);
  const [totalOrdersCount, setTotalOrdersCount] = useState(0);
  const [totalRevenue, setTotalRevenue] = useState(0);
  const [TodayRevenue, setTodayRevenue] = useState(0);
  const [Last7DaysRevenue, setLast7DaysRevenue] = useState(0);

  // Animation refs
  const headerAnim = useRef(new Animated.Value(0)).current;
  const actionAnim = useRef(dashboardItems.map(() => new Animated.Value(0))).current;
  const statsAnim = useRef(new Animated.Value(0)).current;
  const modalAnim = useRef(new Animated.Value(0)).current;

  // Mount animations
  useEffect(() => {
    Animated.parallel([
      Animated.timing(headerAnim, { 
        toValue: 1, 
        duration: 600, 
        easing: Easing.out(Easing.cubic), 
        useNativeDriver: true 
      }),
      Animated.stagger(
        100,
        actionAnim.map((av) => 
          Animated.timing(av, { 
            toValue: 1, 
            duration: 500, 
            easing: Easing.out(Easing.cubic), 
            useNativeDriver: true 
          })
        )
      ),
      Animated.timing(statsAnim, { 
        toValue: 1, 
        duration: 800, 
        easing: Easing.out(Easing.cubic), 
        useNativeDriver: true 
      }),
    ]).start();
  }, []);

  // Modal animations
  useEffect(() => {
    if (showTemplateModal) {
      Animated.timing(modalAnim, {
        toValue: 1,
        duration: 300,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(modalAnim, {
        toValue: 0,
        duration: 300,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    }
  }, [showTemplateModal]);

  // Fetch Dashboard Summary
  const fetchData = async () => {
    try {
      const response = await fetch(`${Baseurl}/api/common/dashboarddetails`);
      const data = await response.json();
      setTotalProductCount(data.ProductCount || 0);
      setTotalCustomerCount(data.CustomerCount || 0);
      setTotalOrdersCount(data.OrderCount || 0);
      setTotalRevenue(data.TotalRevenue || 0);
      setTodayRevenue(data.TodayRevenue || 0);
      setLast7DaysRevenue(data.Last7DaysRevenue || 0);
    } catch (error) {
      console.error("Error fetching dashboard data:", error);
    }
  };

  const onRefresh = React.useCallback(async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }, []);

  useEffect(() => {
    fetchData();
  }, []);

  // Child component for action card
  const ActionCard = ({ item, index }: { item: any; index: number }) => {
    const anim = actionAnim[index];
    const translateY = anim.interpolate({ inputRange: [0, 1], outputRange: [20, 0] });
    const opacity = anim;
    const scalePress = useRef(new Animated.Value(1)).current;

    const onPressIn = () => {
      if (item.enable) {
        Animated.spring(scalePress, { toValue: 0.96, useNativeDriver: true }).start();
      }
    };
    
    const onPressOut = () => {
      if (item.enable) {
        Animated.spring(scalePress, { toValue: 1, useNativeDriver: true }).start();
      }
    };

    const handlePress = () => {
      if (item.enable) {
        navigation.navigate(item.route as never);
      }
    };

    return (
      <Animated.View style={[
        styles.animatedCardWrapper, 
        { 
          opacity, 
          transform: [{ translateY }],
          width: responsive.card.width
        }
      ]}>
        <TouchableOpacity
          activeOpacity={item.enable ? 0.9 : 1}
          onPress={handlePress}
          onPressIn={onPressIn}
          onPressOut={onPressOut}
          style={styles.actionCardTouchable}
        >
          <Animated.View style={{ transform: [{ scale: scalePress }] }}>
            <LinearGradient 
              colors={item.enable ? item.gradient : ['#CBD5E1', '#94A3B8']} 
              style={[
                styles.actionCard,
                { 
                  height: responsive.card.height,
                  opacity: item.enable ? 1 : 0.6 
                }
              ]} 
              start={{ x: 0, y: 0 }} 
              end={{ x: 1, y: 1 }}
            >
              <View style={styles.actionCardContent}>
                <View style={[
                  styles.actionIconContainer,
                  !item.enable && { backgroundColor: 'rgba(255,255,255,0.15)' }
                ]}>
                  {item.iconType === "MaterialCommunityIcons" ? (
                    <MaterialCommunityIcons 
                      name={item.icon} 
                      size={isSmallScreen ? 20 : 24} 
                      color={item.enable ? "white" : "#64748B"} 
                    />
                  ) : (
                    <Ionicons 
                      name={item.icon} 
                      size={isSmallScreen ? 20 : 24} 
                      color={item.enable ? "white" : "#64748B"} 
                    />
                  )}
                </View>
                <Text style={[
                  styles.actionCardText,
                  !item.enable && { color: '#64748B' }
                ]} numberOfLines={1}>
                  {item.title}
                </Text>
              </View>
              {!item.enable && (
                <View style={styles.comingSoonBadge}>
                  <Text style={styles.comingSoonText}>Soon</Text>
                </View>
              )}
            </LinearGradient>
          </Animated.View>
        </TouchableOpacity>
      </Animated.View>
    );
  };

  const TemplateOption = ({ templateName, templateData }: { templateName: string; templateData: any }) => (
    <TouchableOpacity 
      style={[
        styles.templateOption, 
        { 
          backgroundColor: templateData.card, 
          borderColor: activeTemplate === templateName ? templateData.accent : templateData.border 
        }
      ]}
      onPress={() => setActiveTemplate(templateName)}
    >
      <View style={styles.templatePreview}>
        <View style={[styles.templatePreviewPrimary, { backgroundColor: templateData.primary }]} />
        <View style={[styles.templatePreviewSecondary, { backgroundColor: templateData.secondary }]} />
        <View style={[styles.templatePreviewAccent, { backgroundColor: templateData.accent }]} />
      </View>
      <Text style={[styles.templateName, { color: templateData.text }]}>{templateData.name}</Text>
      {activeTemplate === templateName && (
        <View style={[styles.templateSelected, { backgroundColor: templateData.accent }]}>
          <Ionicons name="checkmark" size={16} color="white" />
        </View>
      )}
    </TouchableOpacity>
  );

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: template.primary }]}>
      <StatusBar 
        barStyle={activeTemplate === 'light' ? 'dark-content' : 'light-content'} 
        backgroundColor={template.primary} 
      />
      
      <ScrollView 
        contentContainerStyle={[
          styles.scrollContainer, 
          { 
            backgroundColor: template.primary,
            paddingBottom: responsive.spacing.xl
          }
        ]} 
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl 
            refreshing={refreshing} 
            onRefresh={onRefresh} 
            tintColor={template.accent}
            colors={[template.accent]}
          />
        }
      >
        {/* Header */}
        <Animated.View style={[styles.headerContainer, { 
          opacity: headerAnim, 
          transform: [{ translateY: headerAnim.interpolate({ inputRange: [0, 1], outputRange: [10, 0] }) }],
        }]}>
          <View style={styles.headerContent}>
            <View>
              <Text style={[styles.greeting, { color: template.text }]}>Business Dashboard</Text>
              <Text style={[styles.subtitle, { color: template.textSecondary }]}>
                Welcome back, Admin
              </Text>
            </View>
            <View style={styles.headerActions}>
              <TouchableOpacity 
                style={[styles.templateButton, { backgroundColor: template.secondary }]}
                onPress={() => setShowTemplateModal(true)}
              >
                <Ionicons name="color-palette" size={20} color={template.accent} />
              </TouchableOpacity>
              <TouchableOpacity style={styles.profileButton} activeOpacity={0.8}>
                <View style={[styles.profileImage, { backgroundColor: template.accent }]}>
                  <Text style={styles.profileInitial}>A</Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>
        </Animated.View>

        {/* Balance Card */}
        <Animated.View style={[styles.balanceCard, { 
          backgroundColor: template.card, 
          borderColor: template.border,
          opacity: statsAnim,
          transform: [{ translateY: statsAnim.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }]
        }]}>
          <LinearGradient 
            colors={template.gradient} 
            style={styles.balanceGradient} 
            start={{ x: 0, y: 0 }} 
            end={{ x: 1, y: 1 }}
          >
            <View style={styles.balanceHeader}>
              <Text style={[styles.balanceLabel, { color: 'rgba(255,255,255,0.8)' }]}>
                Total Revenue
              </Text>
              <View style={styles.balanceTrend}>
                <Ionicons name="trending-up" size={16} color="white" />
                <Text style={[styles.trendText, { color: 'white' }]}>12.5%</Text>
              </View>
            </View>
            
            <Text style={[styles.balanceValue, { color: 'white' }]}>
              ${Number(totalRevenue || 0).toLocaleString()}
            </Text>
            
            <View style={styles.balanceStats}>
              <View style={styles.balanceStat}>
                <Text style={[styles.balanceStatLabel, { color: 'rgba(255,255,255,0.7)' }]}>
                  Today
                </Text>
                <Text style={[styles.balanceStatValue, { color: 'white' }]}>
                  ${Number(TodayRevenue || 0).toLocaleString()}
                </Text>
              </View>
              
              <View style={styles.balanceStat}>
                <Text style={[styles.balanceStatLabel, { color: 'rgba(255,255,255,0.7)' }]}>
                  Last 7 Days
                </Text>
                <Text style={[styles.balanceStatValue, { color: 'white' }]}>
                  ${Number(Last7DaysRevenue || 0).toLocaleString()}
                </Text>
              </View>
            </View>
          </LinearGradient>
        </Animated.View>

        {/* Stats Grid */}
        <Animated.View style={[styles.statsContainer, { 
          opacity: statsAnim, 
          transform: [{ translateY: statsAnim.interpolate({ inputRange: [0, 1], outputRange: [20, 0] }) }] 
        }]}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: template.text }]}>
              Business Overview
            </Text>
          </View>
          
          <View style={styles.statsGrid}>
            <View style={[styles.statCard, { backgroundColor: template.card, borderColor: template.border }]}>
              <View style={[styles.statIconContainer, { backgroundColor: 'rgba(59, 130, 246, 0.1)' }]}>
                <MaterialCommunityIcons name="currency-usd" size={24} color="#3B82F6" />
              </View>
              <Text style={[styles.statValue, { color: template.text }]}>
                ${Number(totalRevenue || 0).toLocaleString()}
              </Text>
              <Text style={[styles.statLabel, { color: template.textSecondary }]}>
                Revenue
              </Text>
            </View>
            
            <View style={[styles.statCard, { backgroundColor: template.card, borderColor: template.border }]}>
              <View style={[styles.statIconContainer, { backgroundColor: 'rgba(16, 185, 129, 0.1)' }]}>
                <MaterialCommunityIcons name="cart" size={24} color="#10B981" />
              </View>
              <Text style={[styles.statValue, { color: template.text }]}>
                {totalOrdersCount}
              </Text>
              <Text style={[styles.statLabel, { color: template.textSecondary }]}>
                Orders
              </Text>
            </View>
            
            <View style={[styles.statCard, { backgroundColor: template.card, borderColor: template.border }]}>
              <View style={[styles.statIconContainer, { backgroundColor: 'rgba(139, 92, 246, 0.1)' }]}>
                <MaterialCommunityIcons name="account" size={24} color="#8B5CF6" />
              </View>
              <Text style={[styles.statValue, { color: template.text }]}>
                {totalCustomerCount}
              </Text>
              <Text style={[styles.statLabel, { color: template.textSecondary }]}>
                Customers
              </Text>
            </View>
            
            <View style={[styles.statCard, { backgroundColor: template.card, borderColor: template.border }]}>
              <View style={[styles.statIconContainer, { backgroundColor: 'rgba(245, 158, 11, 0.1)' }]}>
                <MaterialCommunityIcons name="package-variant" size={24} color="#F59E0B" />
              </View>
              <Text style={[styles.statValue, { color: template.text }]}>
                {totalProductCount}
              </Text>
              <Text style={[styles.statLabel, { color: template.textSecondary }]}>
                Products
              </Text>
            </View>
          </View>
        </Animated.View>

        {/* Quick Actions */}
        <View style={styles.actionsContainer}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: template.text }]}>
              Quick Actions
            </Text>
          </View>
          
          <View style={styles.actionsGrid}>
            {dashboardItems.map((item, index) => (
              <ActionCard key={item.title} item={item} index={index} />
            ))}
          </View>
        </View>
      </ScrollView>

      {/* Template Selection Modal */}
      <Modal
        visible={showTemplateModal}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setShowTemplateModal(false)}
      >
        <TouchableOpacity 
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setShowTemplateModal(false)}
        >
          <Animated.View 
            style={[
              styles.modalContent, 
              { 
                backgroundColor: template.card,
                transform: [{
                  translateY: modalAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [300, 0]
                  })
                }]
              }
            ]}
            onStartShouldSetResponder={() => true}
          >
            <Text style={[styles.modalTitle, { color: template.text }]}>
              Choose Theme
            </Text>
            
            <View style={styles.templateOptions}>
              {Object.entries(templates).map(([key, templateData]) => (
                <TemplateOption 
                  key={key} 
                  templateName={key} 
                  templateData={templateData} 
                />
              ))}
            </View>
            
            <TouchableOpacity 
              style={[styles.closeButton, { backgroundColor: template.accent }]}
              onPress={() => setShowTemplateModal(false)}
            >
              <Text style={styles.closeButtonText}>Apply Theme</Text>
            </TouchableOpacity>
          </Animated.View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { 
    flex: 1,
  },
  scrollContainer: { 
    flexGrow: 1,
  },
  
  // Header Styles
  headerContainer: {
    paddingHorizontal: responsive.spacing.md,
    paddingTop: responsive.spacing.md,
    paddingBottom: responsive.spacing.sm,
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  greeting: { 
    fontSize: responsive.xlarge,
    fontWeight: '700',
    marginBottom: responsive.spacing.xs,
  },
  subtitle: { 
    fontSize: responsive.small,
    opacity: 0.8,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: responsive.spacing.sm,
  },
  templateButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileButton: {
    position: 'relative',
  },
  profileImage: { 
    width: 44, 
    height: 44, 
    borderRadius: 22, 
    alignItems: 'center', 
    justifyContent: 'center',
  },
  profileInitial: {
    color: 'white',
    fontSize: responsive.medium,
    fontWeight: 'bold',
  },

  // Balance Card Styles
  balanceCard: {
    marginHorizontal: responsive.spacing.md,
    borderRadius: 16,
    marginBottom: responsive.spacing.lg,
    overflow: 'hidden',
    borderWidth: 1,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.2,
        shadowRadius: 8,
      },
      android: {
        elevation: 4,
      },
    }),
  },
  balanceGradient: {
    padding: responsive.spacing.lg,
  },
  balanceHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: responsive.spacing.sm,
  },
  balanceLabel: {
    fontSize: responsive.small,
  },
  balanceTrend: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.2)',
    paddingHorizontal: responsive.spacing.sm,
    paddingVertical: responsive.spacing.xs,
    borderRadius: 12,
  },
  trendText: {
    fontSize: responsive.small,
    fontWeight: '600',
    marginLeft: responsive.spacing.xs,
  },
  balanceValue: {
    fontSize: responsive.xlarge,
    fontWeight: '800',
    marginBottom: responsive.spacing.lg,
  },
  balanceStats: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: responsive.spacing.md,
  },
  balanceStat: {
    flex: 1,
    alignItems: 'flex-start',
  },
  balanceStatLabel: {
    fontSize: responsive.small,
    marginBottom: responsive.spacing.xs,
  },
  balanceStatValue: {
    fontWeight: '700',
    fontSize: responsive.medium,
  },

  // Stats Section Styles
  statsContainer: { 
    paddingHorizontal: responsive.spacing.md,
    marginBottom: responsive.spacing.lg,
  },
  sectionHeader: { 
    marginBottom: responsive.spacing.md,
  },
  sectionTitle: { 
    fontSize: responsive.large,
    fontWeight: '700',
  },
  statsGrid: { 
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: responsive.spacing.sm,
  },
  statCard: {
    width: isTablet ? (width - 64) / 2 : (width - 40) / 2,
    borderRadius: 16,
    padding: responsive.spacing.md,
    borderWidth: 1,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  statIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: responsive.spacing.sm,
  },
  statValue: { 
    fontSize: responsive.medium,
    fontWeight: '700',
    marginBottom: responsive.spacing.xs,
  },
  statLabel: { 
    fontSize: responsive.small,
    opacity: 0.8,
  },

  // Quick Actions Styles
  actionsContainer: { 
    paddingHorizontal: responsive.spacing.md,
  },
  actionsGrid: { 
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: responsive.spacing.sm,
    justifyContent: 'flex-start',
  },
  animatedCardWrapper: {
    marginBottom: responsive.spacing.sm,
  },
  actionCardTouchable: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  actionCard: {
    borderRadius: 16,
    padding: responsive.spacing.md,
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
      },
      android: {
        elevation: 2,
      },
    }),
  },
  actionCardContent: {
    flex: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  actionIconContainer: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.22)',
    marginBottom: responsive.spacing.sm,
  },
  actionCardText: { 
    fontSize: responsive.small,
    fontWeight: '600',
    color: 'white',
    textAlign: 'center',
  },
  comingSoonBadge: {
    position: 'absolute',
    top: responsive.spacing.sm,
    right: responsive.spacing.sm,
    backgroundColor: 'rgba(0,0,0,0.25)',
    paddingHorizontal: responsive.spacing.sm,
    paddingVertical: responsive.spacing.xs,
    borderRadius: 8,
  },
  comingSoonText: {
    color: '#ffffff',
    fontSize: responsive.small - 2,
    fontWeight: '500',
  },

  // Modal Styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: responsive.spacing.lg,
    minHeight: 300,
  },
  modalTitle: {
    fontSize: responsive.large,
    fontWeight: '700',
    marginBottom: responsive.spacing.lg,
    textAlign: 'center',
  },
  templateOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: responsive.spacing.md,
    marginBottom: responsive.spacing.lg,
  },
  templateOption: {
    width: (width - 80) / 2,
    borderRadius: 16,
    padding: responsive.spacing.md,
    borderWidth: 2,
    alignItems: 'center',
  },
  templatePreview: {
    width: '100%',
    height: 60,
    borderRadius: 12,
    marginBottom: responsive.spacing.sm,
    flexDirection: 'row',
    overflow: 'hidden',
  },
  templatePreviewPrimary: {
    flex: 3,
  },
  templatePreviewSecondary: {
    flex: 2,
  },
  templatePreviewAccent: {
    flex: 1,
  },
  templateName: {
    fontSize: responsive.small,
    fontWeight: '600',
  },
  templateSelected: {
    position: 'absolute',
    top: -8,
    right: -8,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeButton: {
    paddingVertical: responsive.spacing.md,
    borderRadius: 12,
    alignItems: 'center',
  },
  closeButtonText: {
    color: 'white',
    fontSize: responsive.medium,
    fontWeight: '600',
  },
});