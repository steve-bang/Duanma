/**
 * Mục đích: menu ⋮ của màn chi tiết — bảng đáy liệt kê các thao tác phụ (Sửa, Lưu trữ…); thao tác nguy hiểm tô đỏ.
 * Phụ thuộc: BottomSheet, ui.
 */
import { t } from '@pfm/i18n';
import { MoreVertical } from 'lucide-react-native';
import React, { useState } from 'react';
import { BottomSheet } from '@/components/sheet';
import { Button, IconButton } from '@/components/ui';
import { useTheme } from '@/theme';

export interface MenuAction {
  label: string;
  onPress: () => void;
  danger?: boolean;
}

/** Nút ⋮ cho `PageHeader.right`; bấm mở bảng đáy các thao tác, chọn xong tự đóng. */
export function ActionMenu({ actions }: { actions: MenuAction[] }) {
  const th = useTheme();
  const [open, setOpen] = useState(false);
  if (actions.length === 0) return null;
  return (
    <>
      <IconButton label={t('menu.more')} onPress={() => setOpen(true)}>
        <MoreVertical size={22} color={th.c.ink} />
      </IconButton>
      <BottomSheet visible={open} onClose={() => setOpen(false)} title={t('menu.title')}>
        {actions.map((a) => (
          <Button
            key={a.label}
            kind={a.danger ? 'danger' : 'secondary'}
            label={a.label}
            onPress={() => {
              setOpen(false);
              a.onPress();
            }}
          />
        ))}
      </BottomSheet>
    </>
  );
}
