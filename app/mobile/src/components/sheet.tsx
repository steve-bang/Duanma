/** Mục đích: bảng đáy dùng chung (tiêu đề, nội dung cuộn, chạm nền để đóng). Truy cập: modal, nền có nhãn "Đóng". */
import { t } from '@pfm/i18n';
import React from 'react';
import { Modal, Pressable, ScrollView, View } from 'react-native';
import { T } from '@/components/ui';
import { useTheme } from '@/theme';

export function BottomSheet({ visible, onClose, title, children }: { visible: boolean; onClose: () => void; title: string; children: React.ReactNode }) {
  const th = useTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityLabel={t('currency.pick.close')} onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }} />
      <View accessibilityViewIsModal style={{ maxHeight: '90%', backgroundColor: th.c.canvas, borderTopLeftRadius: th.r.lg, borderTopRightRadius: th.r.lg }}>
        <ScrollView contentContainerStyle={{ padding: th.s.s20, gap: th.s.smd }} keyboardShouldPersistTaps="handled">
          <T v="sectionTitle" accessibilityRole="header">{title}</T>
          {children}
        </ScrollView>
      </View>
    </Modal>
  );
}
