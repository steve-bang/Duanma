/**
 * Mục đích: câu "Điều khoản" và "Chính sách quyền riêng tư" có liên kết khi đã cấu hình đường dẫn (`legal.termsUrl/privacyUrl`);
 * chưa có đường dẫn thì chỉ in đậm tên (nội dung pháp lý là [CẦN ĐIỀN], không tự bịa).
 * Phụ thuộc: AppRuntime (cfg), ui, i18n.
 */
import { t, type MessageKey } from '@pfm/i18n';
import React from 'react';
import { Linking } from 'react-native';
import { T } from '@/components/ui';
import { useRuntime } from '@/runtime/AppRuntime';

/** Chèn hai tên văn bản vào mẫu chuỗi có `{terms}` và `{privacy}`. */
export function TermsText({
  template,
  v = 'secondary',
}: {
  template: MessageKey;
  v?: 'secondary' | 'caption';
}) {
  const { cfg } = useRuntime();
  const parts = t(template).split(/(\{terms\}|\{privacy\})/);
  return (
    <T v={v} color="inkSecondary">
      {parts.map((p, i) => {
        if (p !== '{terms}' && p !== '{privacy}') return p;
        const isTerms = p === '{terms}';
        const url = isTerms ? cfg.legal.termsUrl : cfg.legal.privacyUrl;
        const name = t(isTerms ? 'auth.terms.terms' : 'auth.terms.privacy');
        return (
          <T
            key={i}
            v={v}
            color={url ? 'primary' : 'ink'}
            accessibilityRole={url ? 'link' : undefined}
            onPress={url ? () => void Linking.openURL(url) : undefined}
            style={{ fontWeight: '600' }}
          >
            {name}
          </T>
        );
      })}
    </T>
  );
}
