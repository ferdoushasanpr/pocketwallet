import {
  ArrowLeftRight,
  Banknote,
  BookOpen,
  Briefcase,
  Building2,
  Car,
  CircleDollarSign,
  Coffee,
  CreditCard,
  Dumbbell,
  Film,
  Gift,
  GraduationCap,
  HeartPulse,
  Home,
  Landmark,
  Laptop,
  Phone,
  PiggyBank,
  Plane,
  Shield,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Store,
  Tag,
  TrendingUp,
  Utensils,
  Wallet,
  Wifi,
  Zap,
  type LucideIcon,
} from 'lucide-react-native';
import React from 'react';
import { StyleSheet, View } from 'react-native';

const ICON_MAP: Record<string, LucideIcon> = {
  Utensils,
  Car,
  ShoppingBag,
  Film,
  HeartPulse,
  GraduationCap,
  Zap,
  Home,
  Plane,
  Sparkles,
  Briefcase,
  Store,
  Laptop,
  TrendingUp,
  Building2,
  Gift,
  CircleDollarSign,
  Coffee,
  Wifi,
  Phone,
  Dumbbell,
  BookOpen,
  Shield,
  Wallet,
  Banknote,
  Smartphone,
  Landmark,
  CreditCard,
  PiggyBank,
  ArrowLeftRight,
  Tag,
};

export function getLucideIcon(name: string): LucideIcon {
  return ICON_MAP[name] ?? Tag;
}

interface IconBadgeProps {
  name: string;
  color: string;
  size?: number;
  containerSize?: number;
  softBackground?: boolean;
}

export function IconBadge({
  name,
  color,
  size = 20,
  containerSize = 42,
  softBackground = true,
}: IconBadgeProps) {
  return (
    <View
      style={[
        styles.container,
        {
          width: containerSize,
          height: containerSize,
          borderRadius: Math.round(containerSize * 0.32),
          backgroundColor: softBackground ? `${color}1F` : color,
        },
      ]}>
      {React.createElement(getLucideIcon(name), {
        size,
        color: softBackground ? color : '#FFFFFF',
        strokeWidth: 2.1,
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
