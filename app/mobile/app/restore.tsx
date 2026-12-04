/**
 * Mục đích: Khôi phục dữ liệu từ bản sao lưu JSON (AUD-01) — chọn tệp hoặc dán nội dung → xem trước → xác nhận.
 * Quy tắc: gộp theo mã, không ghi đè/xóa dữ liệu đang có; lỗi thì không thay đổi gì (xem data/restore.ts).
 * Phụ thuộc: runtime.restoreBackup, logic/restoreVm, expo-document-picker.
 */
import { t, tf, type MessageKey } from '@pfm/i18n';
import type { RestoreSummary } from '@pfm/data';
import * as DocumentPicker from 'expo-document-picker';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Alert } from 'react-native';
import { Button, Card, Field, Screen, T } from '@/components/ui';
import { formatDate } from '@/logic/format';
import { restoreErrorKey, summaryLines, totalAdded } from '@/logic/restoreVm';
import { useRuntime } from '@/runtime/AppRuntime';

export default function Restore() {
  const router = useRouter();
  const { restoreBackup } = useRuntime();
  const [text, setText] = useState('');
  const [preview, setPreview] = useState<RestoreSummary>();
  const [err, setErr] = useState<MessageKey>();
  const [busy, setBusy] = useState(false);

  const check = (content: string) => {
    try {
      setPreview(restoreBackup(content, true));
      setErr(undefined);
    } catch (e) {
      setPreview(undefined);
      setErr(restoreErrorKey(e));
    }
  };
  const pick = async () => {
    setBusy(true);
    try {
      const r = await DocumentPicker.getDocumentAsync({
        type: ['application/json', 'text/plain', 'text/*'],
        copyToCacheDirectory: true,
      });
      if (r.canceled || !r.assets[0]) return;
      const content = await (await fetch(r.assets[0].uri)).text();
      setText(content);
      check(content);
    } catch {
      setPreview(undefined);
      setErr('state.error.title');
    } finally {
      setBusy(false);
    }
  };
  const apply = () => {
    setBusy(true);
    try {
      const r = restoreBackup(text, false);
      Alert.alert(tf('restore.done', { n: totalAdded(r) }));
      router.back();
    } catch (e) {
      setPreview(undefined);
      setErr(restoreErrorKey(e));
    } finally {
      setBusy(false);
    }
  };

  const added = preview ? totalAdded(preview) : 0;
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">
        {t('restore.title')}
      </T>
      <T color="inkSecondary">{t('restore.body')}</T>
      <Button kind="secondary" label={t('restore.pick')} onPress={() => void pick()} disabled={busy} />
      <Field
        label={t('restore.paste')}
        value={text}
        onChangeText={(v) => {
          setText(v);
          setPreview(undefined);
          setErr(undefined);
        }}
        multiline
        autoCapitalize="none"
        autoCorrect={false}
        style={{ minHeight: 96 }}
      />
      {text.trim() !== '' && !preview && (
        <Button label={t('restore.check')} onPress={() => check(text)} disabled={busy} />
      )}
      {err && (
        <T color="error" accessibilityLiveRegion="polite">
          {t(err)}
        </T>
      )}
      {preview && (
        <Card style={{ gap: 6 }} accessibilityRole="alert">
          {preview.exportedAt ? (
            <T v="secondary" color="inkSecondary">
              {tf('restore.exported_at', { time: formatDate(preview.exportedAt.slice(0, 10)) })}
            </T>
          ) : null}
          <T v="sectionTitle">{added > 0 ? tf('restore.preview', { n: added }) : t('restore.nothing')}</T>
          {summaryLines(preview).map((l) => (
            <T key={l.section} v="secondary">
              {tf('restore.line', {
                label: t(`restore.section.${l.section}` as MessageKey),
                add: l.add,
                skip: l.skip,
              })}
            </T>
          ))}
        </Card>
      )}
      {preview && added > 0 && (
        <Button label={t('restore.confirm')} onPress={apply} disabled={busy} />
      )}
      <Button kind="secondary" label={t('common.back')} onPress={() => router.back()} />
    </Screen>
  );
}
