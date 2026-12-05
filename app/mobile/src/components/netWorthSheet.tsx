/**
 * Mục đích: sheet "Tài sản ròng được tính thế nào" (NW-02) — công thức và bảng số thật của người dùng.
 * Quy tắc: NW-BR-001/005 (Tài sản ròng = Tiền + Tài sản khác − Nợ; tiền trong tài khoản tính một lần); số theo tùy chọn ẩn số dư.
 */
import { t } from '@pfm/i18n';
import React from 'react';
import { Modal, Pressable, View } from 'react-native';
import { Button, MoneyText, T } from '@/components/ui';
import { useTheme } from '@/theme';

export interface HowRow {
  label: string;
  text: string;
  strong?: boolean;
}

export function NetWorthHowSheet({ visible, rows, onClose }: { visible: boolean; rows: HowRow[]; onClose: () => void }) {
  const th = useTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable accessibilityLabel={t('reports.filter.close')} onPress={onClose} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' }} />
      <View
        accessibilityViewIsModal
        style={{ backgroundColor: th.c.canvas, borderTopLeftRadius: th.r.lg, borderTopRightRadius: th.r.lg, padding: th.s.s20, gap: th.s.smd }}
      >
        <T v="sectionTitle" accessibilityRole="header">
          {t('wealth.how_title')}
        </T>
        <T v="cardTitle">{t('wealth.how_formula')}</T>
        <View style={{ borderWidth: 1, borderColor: th.c.hairline, borderRadius: th.r.md, backgroundColor: th.c.surface }}>
          {rows.map((r, i) => (
            <View
              key={r.label}
              style={{
                flexDirection: 'row', justifyContent: 'space-between', gap: th.s.ssm, minHeight: 44, alignItems: 'center',
                paddingHorizontal: th.s.smd, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: th.c.hairline,
              }}
            >
              <T v="secondary" color={r.strong ? 'ink' : 'inkSecondary'} style={r.strong ? { fontWeight: '600' } : undefined}>
                {r.label}
              </T>
              <MoneyText text={r.text} />
            </View>
          ))}
        </View>
        <T v="caption" color="inkTertiary">
          {t('wealth.how_note')}
        </T>
        <Button label={t('wealth.how_ok')} onPress={onClose} />
      </View>
    </Modal>
  );
}
