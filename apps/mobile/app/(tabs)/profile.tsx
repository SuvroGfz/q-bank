import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Linking,
  Switch,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import {
  Shield,
  Sun,
  Moon,
  LogOut,
  ExternalLink,
  Users,
  Lock,
  ChevronRight,
  BarChart3,
  BookOpen,
  Settings,
  ShieldCheck,
  Trash2,
} from 'lucide-react-native';
import { useAuth } from '../../src/contexts/AuthContext';
import { useTheme } from '../../src/contexts/ThemeContext';
import { getWebBaseUrl } from '../../src/lib/links';
import { clearMobileCache } from '../../src/hooks/useAsync';
import { Card } from '../../src/components/ui/Card';

export default function ProfileScreen() {
  const { user, session, isAdmin, signOut } = useAuth();
  const { isDark, colors, toggleTheme } = useTheme();
  const router = useRouter();
  const [deletingAccount, setDeletingAccount] = useState(false);

  const displayName = user?.user_metadata?.full_name || user?.email || 'Student';
  const avatarUrl = user?.user_metadata?.avatar_url;
  const initials = displayName[0]?.toUpperCase() || 'Q';
  const webUrl = getWebBaseUrl();

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'Permanently delete your QBank account, profile, subject access grants, and API keys? This cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Continue',
          style: 'destructive',
          onPress: () => {
            Alert.alert(
              'Final Confirmation',
              `Confirm permanent deletion of ${user?.email || 'your account'}?`,
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete Forever',
                  style: 'destructive',
                  onPress: async () => {
                    if (!session?.access_token) {
                      Alert.alert('Error', 'Please sign in again before deleting your account.');
                      return;
                    }
                    setDeletingAccount(true);
                    try {
                      const res = await fetch(`${webUrl}/api/account`, {
                        method: 'DELETE',
                        headers: {
                          Authorization: `Bearer ${session.access_token}`,
                        },
                      });
                      const body = (await res.json().catch(() => ({}))) as { error?: string };
                      if (!res.ok) {
                        throw new Error(body.error || 'Failed to delete account');
                      }
                      clearMobileCache();
                      await signOut().catch(() => {});
                      Alert.alert('Account Deleted', 'Your account and data have been removed.');
                    } catch (err) {
                      Alert.alert(
                        'Delete Failed',
                        err instanceof Error
                          ? err.message
                          : `Unable to delete account right now. You can also use ${webUrl}/delete-account.`
                      );
                    } finally {
                      setDeletingAccount(false);
                    }
                  },
                },
              ]
            );
          },
        },
      ]
    );
  };

  return (
    <ScrollView
      style={[styles.screen, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
    >
      {/* User Card */}
      <Card style={styles.userCard}>
        <View style={styles.userRow}>
          {avatarUrl ? (
            <Image source={{ uri: avatarUrl }} style={styles.avatar} />
          ) : (
            <View style={[styles.avatarFallback, { backgroundColor: 'rgba(13, 148, 136, 0.14)' }]}>
              <Text style={[styles.avatarInitial, { color: colors.primary }]}>{initials}</Text>
            </View>
          )}
          <View style={styles.userInfo}>
            <View style={styles.nameRow}>
              <Text style={[styles.userName, { color: colors.foreground }]} numberOfLines={1}>
                {displayName}
              </Text>
              {isAdmin ? (
                <View style={styles.adminBadge}>
                  <Shield size={12} color="#D97706" />
                  <Text style={styles.adminBadgeText}>Admin</Text>
                </View>
              ) : null}
            </View>
            {user?.email ? (
              <Text style={[styles.userEmail, { color: colors.mutedForeground }]} numberOfLines={1}>
                {user.email}
              </Text>
            ) : null}
          </View>
        </View>
      </Card>

      {/* Admin Console (when signed in as Admin) */}
      {isAdmin ? (
        <Card
          style={[
            styles.adminNoticeCard,
            {
              borderColor: 'rgba(13, 148, 136, 0.35)',
              backgroundColor: colors.card,
            },
          ]}
        >
          <View style={styles.noticeHeader}>
            <Shield size={18} color={colors.primary} />
            <Text style={[styles.noticeTitle, { color: colors.foreground }]}>
              Admin Console
            </Text>
          </View>
          <Text style={[styles.noticeBody, { color: colors.mutedForeground }]}>
            Manage users, roles, account status, subject access, content, and MCP API keys right from mobile.
          </Text>

          <View style={{ gap: 8, marginTop: 4 }}>
            <TouchableOpacity
              onPress={() => router.push('/admin' as never)}
              activeOpacity={0.8}
              style={[
                styles.adminNavRow,
                { borderColor: colors.border, backgroundColor: colors.background },
              ]}
            >
              <View style={styles.adminNavLeft}>
                <BarChart3 size={16} color={colors.primary} />
                <Text style={[styles.adminNavText, { color: colors.foreground }]}>
                  Admin Overview
                </Text>
              </View>
              <ChevronRight size={16} color={colors.mutedForeground} />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => router.push('/admin/users' as never)}
              activeOpacity={0.8}
              style={[
                styles.adminNavRow,
                { borderColor: colors.border, backgroundColor: colors.background },
              ]}
            >
              <View style={styles.adminNavLeft}>
                <Users size={16} color="#F59E0B" />
                <Text style={[styles.adminNavText, { color: colors.foreground }]}>
                  Manage Users &amp; Roles
                </Text>
              </View>
              <ChevronRight size={16} color={colors.mutedForeground} />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => router.push('/admin/access' as never)}
              activeOpacity={0.8}
              style={[
                styles.adminNavRow,
                { borderColor: colors.border, backgroundColor: colors.background },
              ]}
            >
              <View style={styles.adminNavLeft}>
                <Lock size={16} color="#10B981" />
                <Text style={[styles.adminNavText, { color: colors.foreground }]}>
                  Subject Access Control
                </Text>
              </View>
              <ChevronRight size={16} color={colors.mutedForeground} />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => router.push('/admin/content' as never)}
              activeOpacity={0.8}
              style={[
                styles.adminNavRow,
                { borderColor: colors.border, backgroundColor: colors.background },
              ]}
            >
              <View style={styles.adminNavLeft}>
                <BookOpen size={16} color="#3B82F6" />
                <Text style={[styles.adminNavText, { color: colors.foreground }]}>
                  Manage Content
                </Text>
              </View>
              <ChevronRight size={16} color={colors.mutedForeground} />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => router.push('/admin/settings' as never)}
              activeOpacity={0.8}
              style={[
                styles.adminNavRow,
                { borderColor: colors.border, backgroundColor: colors.background },
              ]}
            >
              <View style={styles.adminNavLeft}>
                <Settings size={16} color={colors.primary} />
                <Text style={[styles.adminNavText, { color: colors.foreground }]}>
                  MCP Settings &amp; API Keys
                </Text>
              </View>
              <ChevronRight size={16} color={colors.mutedForeground} />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            onPress={() => Linking.openURL(`${webUrl}/admin`)}
            activeOpacity={0.8}
            style={[styles.webBtn, { borderColor: colors.border }]}
          >
            <ExternalLink size={14} color={colors.mutedForeground} />
            <Text style={[styles.webBtnText, { color: colors.mutedForeground }]}>
              Open Full Web Admin (Content &amp; MCP)
            </Text>
          </TouchableOpacity>
        </Card>
      ) : null}

      {/* Appearance */}
      <Card>
        <View style={styles.settingRow}>
          <View style={styles.settingLeft}>
            {isDark ? (
              <Moon size={20} color="#FBBF24" />
            ) : (
              <Sun size={20} color="#F59E0B" />
            )}
            <View>
              <Text style={[styles.settingTitle, { color: colors.foreground }]}>Dark Mode</Text>
              <Text style={[styles.settingSub, { color: colors.mutedForeground }]}>
                {isDark ? 'Using dark theme' : 'Using light theme'}
              </Text>
            </View>
          </View>
          <Switch
            value={isDark}
            onValueChange={toggleTheme}
            trackColor={{ false: colors.muted, true: colors.primary }}
            thumbColor="#FFFFFF"
          />
        </View>
      </Card>

      {/* Legal & Account */}
      <Card style={{ gap: 8 }}>
        <TouchableOpacity
          onPress={() => Linking.openURL(`${webUrl}/privacy`)}
          activeOpacity={0.8}
          style={[
            styles.adminNavRow,
            { borderColor: colors.border, backgroundColor: colors.background },
          ]}
        >
          <View style={styles.adminNavLeft}>
            <ShieldCheck size={16} color={colors.primary} />
            <Text style={[styles.adminNavText, { color: colors.foreground }]}>
              Privacy Policy
            </Text>
          </View>
          <ExternalLink size={15} color={colors.mutedForeground} />
        </TouchableOpacity>

        <TouchableOpacity
          disabled={deletingAccount}
          onPress={handleDeleteAccount}
          activeOpacity={0.8}
          style={[
            styles.adminNavRow,
            {
              borderColor: 'rgba(244, 63, 94, 0.35)',
              backgroundColor: 'rgba(244, 63, 94, 0.06)',
              opacity: deletingAccount ? 0.6 : 1,
            },
          ]}
        >
          <View style={styles.adminNavLeft}>
            <Trash2 size={16} color={colors.destructive} />
            <Text style={[styles.adminNavText, { color: colors.destructive }]}>
              {deletingAccount ? 'Deleting Account…' : 'Delete Account'}
            </Text>
          </View>
          <ChevronRight size={16} color={colors.destructive} />
        </TouchableOpacity>
      </Card>

      {/* Sign Out */}
      <TouchableOpacity
        onPress={signOut}
        activeOpacity={0.85}
        style={[
          styles.signOutBtn,
          { borderColor: colors.border, backgroundColor: colors.card },
        ]}
      >
        <LogOut size={18} color={colors.destructive} />
        <Text style={[styles.signOutText, { color: colors.destructive }]}>Sign Out</Text>
      </TouchableOpacity>

      <Text style={[styles.footer, { color: colors.mutedForeground }]}>
        QBank Mobile • HSC Question Bank & Solutions 🇧🇩
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: 16, gap: 14 },
  userCard: { padding: 16 },
  userRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: { width: 52, height: 52, borderRadius: 26 },
  avatarFallback: {
    width: 52,
    height: 52,
    borderRadius: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: { fontSize: 20, fontWeight: '700' },
  userInfo: { flex: 1, gap: 3 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  userName: { fontSize: 17, fontWeight: '700', flexShrink: 1 },
  userEmail: { fontSize: 13 },
  adminBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  adminBadgeText: { fontSize: 11, fontWeight: '700', color: '#D97706' },
  adminNoticeCard: { gap: 10 },
  noticeHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  noticeTitle: { fontSize: 15, fontWeight: '700' },
  noticeBody: { fontSize: 13, lineHeight: 19 },
  adminNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  adminNavLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  adminNavText: { fontSize: 14, fontWeight: '600' },
  webBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    paddingHorizontal: 12,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 2,
  },
  webBtnText: { fontSize: 13, fontWeight: '600' },
  settingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  settingLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  settingTitle: { fontSize: 15, fontWeight: '600' },
  settingSub: { fontSize: 12, marginTop: 1 },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
  },
  signOutText: { fontSize: 15, fontWeight: '600' },
  footer: { fontSize: 12, textAlign: 'center', marginTop: 8 },
});
