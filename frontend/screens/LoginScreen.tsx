import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Animated,
  Image,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';

export default function LoginScreen() {
  const navigation = useNavigation();
  const { width, height } = useWindowDimensions();
  const isSmallDevice = width < 375;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [fadeAnim] = useState(new Animated.Value(1));
  const [shakeAnim] = useState(new Animated.Value(0));

  const handleLogin = () => {
    if (!email || !password) {
     // triggerShake();
     // return;
    }

    setIsLoading(true);
    Animated.timing(fadeAnim, {
      toValue: 0.7,
      duration: 200,
      useNativeDriver: true,
    }).start();

    setTimeout(() => {
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }).start(() => {
        setIsLoading(false);
        navigation.navigate('Dashboard');
      });
    }, 1500);
  };

  const triggerShake = () => {
    Animated.sequence([
      Animated.timing(shakeAnim, { toValue: 10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: -10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 10, duration: 50, useNativeDriver: true }),
      Animated.timing(shakeAnim, { toValue: 0, duration: 50, useNativeDriver: true }),
    ]).start();
  };

  const shakeStyle = {
    transform: [{ translateX: shakeAnim }],
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.flex}>
        <ScrollView contentContainerStyle={styles.scrollView} keyboardShouldPersistTaps="handled">
          <Animated.View style={[styles.container(width), { opacity: fadeAnim }]}>
            {/* Logo */}
            <View style={styles.logoContainer}>
              <Image
                source={require('../assets/logo.jpg')} // ✅ Make sure this file exists!
                style={styles.logo(width)}
                resizeMode="contain"
              />
            </View>

            {/* Title */}
            <Text style={styles.title(isSmallDevice)}>Welcome Back</Text>
            <Text style={styles.subtitle(isSmallDevice)}>Sign in to continue</Text>

            {/* Inputs */}
            <Animated.View style={[styles.inputContainer(height), shakeStyle]}>
              <View style={styles.inputWrapper(width, height)}>
                <Ionicons name="mail-outline" size={width * 0.06} color="#94A3B8" style={styles.icon(width)} />
                <TextInput
                  placeholder="Email Address"
                  placeholderTextColor="#94A3B8"
                  value={email}
                  onChangeText={setEmail}
                  style={styles.input(isSmallDevice)}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
              </View>

              <View style={styles.inputWrapper(width, height)}>
                <Ionicons name="lock-closed-outline" size={width * 0.06} color="#94A3B8" style={styles.icon(width)} />
                <TextInput
                  placeholder="Password"
                  placeholderTextColor="#94A3B8"
                  value={password}
                  onChangeText={setPassword}
                  style={styles.input(isSmallDevice)}
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                />
                <TouchableOpacity style={styles.toggleIcon(width)} onPress={() => setShowPassword(!showPassword)}>
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={width * 0.06}
                    color="#94A3B8"
                  />
                </TouchableOpacity>
              </View>

              <TouchableOpacity style={{ alignSelf: 'flex-end', marginTop: height * 0.01 }}>
                <Text style={styles.forgotText(isSmallDevice)}>Forgot Password?</Text>
              </TouchableOpacity>
            </Animated.View>

            {/* Sign In Button */}
            <TouchableOpacity
              style={[styles.button(height), isLoading && styles.buttonDisabled]}
              onPress={handleLogin}
              disabled={isLoading}
            >
              {isLoading ? <ActivityIndicator color="#fff" /> : <Text style={styles.buttonText}>Sign In</Text>}
            </TouchableOpacity>

            {/* Divider */}
            <View style={styles.dividerContainer(height)}>
              <View style={styles.dividerLine} />
              <Text style={styles.dividerText(isSmallDevice)}>OR</Text>
              <View style={styles.dividerLine} />
            </View>

            {/* Social Icons */}
            <View style={styles.socialContainer(height)}>
              <TouchableOpacity style={styles.socialButton(width)}>
                <Ionicons name="logo-google" size={width * 0.07} color="#DB4437" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.socialButton(width)}>
                <Ionicons name="logo-facebook" size={width * 0.07} color="#4267B2" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.socialButton(width)}>
                <Ionicons name="logo-apple" size={width * 0.07} color="#000" />
              </TouchableOpacity>
            </View>

            {/* Footer */}
            <View style={styles.footer(height)}>
              <Text style={styles.footerText(isSmallDevice)}>Don't have an account?</Text>
              <TouchableOpacity onPress={() => navigation.navigate('SignUp')}>
                <Text style={styles.footerLink}> Sign Up</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

// 💡 Responsive StyleSheet
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#fff',
  },
  flex: {
    flex: 1,
  },
  scrollView: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  container: width => ({
    paddingHorizontal: width * 0.08,
    flex: 1,
    justifyContent: 'center',
  }),
  logoContainer: {
    alignItems: 'center',
    marginBottom: 20,
  },
  logo: width => ({
    width: width * 0.3,
    height: width * 0.3,
    borderRadius: width * 0.15,
  }),
  title: small => ({
    fontSize: small ? 24 : 28,
    fontWeight: '700',
    textAlign: 'center',
    color: '#1E293B',
  }),
  subtitle: small => ({
    fontSize: small ? 14 : 16,
    textAlign: 'center',
    color: '#64748B',
    marginBottom: 20,
  }),
  inputContainer: height => ({
    marginBottom: height * 0.03,
  }),
  inputWrapper: (width, height) => ({
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: width * 0.04,
    height: height * 0.065,
    marginBottom: 12,
  }),
  icon: width => ({
    marginRight: width * 0.03,
  }),
  input: small => ({
    flex: 1,
    fontSize: small ? 14 : 16,
    color: '#1E293B',
  }),
  toggleIcon: width => ({
    padding: width * 0.02,
  }),
  forgotText: small => ({
    color: '#3B82F6',
    fontSize: small ? 13 : 14,
    fontWeight: '500',
  }),
  button: height => ({
    backgroundColor: '#3B82F6',
    height: height * 0.065,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
  }),
  buttonDisabled: {
    backgroundColor: '#93C5FD',
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  dividerContainer: height => ({
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: height * 0.03,
  }),
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  dividerText: small => ({
    color: '#64748B',
    paddingHorizontal: 12,
    fontSize: small ? 13 : 14,
  }),
  socialContainer: height => ({
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: height * 0.02,
  }),
  socialButton: width => ({
    width: width * 0.14,
    height: width * 0.14,
    maxWidth: 56,
    maxHeight: 56,
    borderRadius: width * 0.07,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: width * 0.02,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  }),
  footer: height => ({
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: height * 0.02,
  }),
  footerText: small => ({
    color: '#64748B',
    fontSize: small ? 13 : 14,
  }),
  footerLink: {
    color: '#3B82F6',
    fontSize: 14,
    fontWeight: '600',
  },
});
