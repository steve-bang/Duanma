/**
 * Mục đích: sửa tài sản (AST-04) — tên, loại, ngày sở hữu; giá trị đổi bằng "Cập nhật giá trị" để có lịch sử.
 * Quy tắc: AST-BR-002..005 (giá trị chỉ đổi qua định giá), AST-BR-003 (loại trong cấu hình).
 * Phụ thuộc: logic/wealthForm, WealthService.editAsset, useData, ui.
 */
import { hasKey, t, type MessageKey } from '@pfm/i18n';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useState } from 'react';
import { domainErrorKey } from '@/logic/authErrors';
import { formatDate } from '@/logic/format';
import { codeLabel } from '@/logic/labels';
import { validateAssetEdit, type AssetEditState } from '@/logic/wealthForm';
import { wealthTypeLook } from '@/logic/wealthVm';
import { Button, Choice, Field, PageHeader, Screen, StateView, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';

export default function AssetEdit() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { cfg, wealth, bump } = useRuntime();
  const { state, reload } = useData();
  const [form, setForm] = useState<AssetEditState>();
  const [errors, setErrors] = useState<Partial<Record<'name' | 'date', MessageKey>>>({});
  const [fail, setFail] = useState<MessageKey>();
  const shown = state.kind === 'ready' && !state.data.assets.some((a) => a.id === id) ? ({ kind: 'empty' } as const) : state;
  return (
    <Screen>
      <PageHeader title={t('asset.edit')} onBack={() => router.back()} />
      <StateView state={shown} onRetry={reload} empty={{ title: t('asset.empty'), body: '' }}>
        {(d) => {
          const a = d.assets.find((x) => x.id === id)!;
          const f: AssetEditState = form ?? { name: a.name, type: a.type, dateText: a.acquiredOn ? formatDate(a.acquiredOn) : '' };
          const set = (p: Partial<AssetEditState>) => setForm({ ...f, ...p });
          const save = () => {
            const r = validateAssetEdit(f);
            setErrors(r.ok ? {} : r.errors);
            if (!r.ok) return;
            try {
              wealth?.editAsset(a.id, r.patch);
              bump();
              router.back();
            } catch (e) {
              setFail(domainErrorKey(e, hasKey));
            }
          };
          return (
            <>
              <T v="label">{t('asset.type')}</T>
              <Choice
                label={t('asset.type')}
                value={f.type}
                onChange={(type) => set({ type })}
                options={cfg.assetTypes.map((v) => ({ value: v, label: codeLabel('asset.type', v), look: wealthTypeLook('asset', v, cfg) }))}
              />
              <Field label={t('asset.name')} value={f.name} onChangeText={(v) => set({ name: v })} error={errors.name} />
              <Field label={`${t('asset.acquired_on')} (${t('common.optional')})`} value={f.dateText} onChangeText={(v) => set({ dateText: v })} keyboardType="numbers-and-punctuation" help={t('txn.date.help')} error={errors.date} />
              <T v="caption" color="inkTertiary">{t('asset.edit.hint')}</T>
              {fail && <T v="secondary" color="error" accessibilityLiveRegion="polite">{t(fail)}</T>}
              <Button label={t('common.save')} onPress={save} />
            </>
          );
        }}
      </StateView>
    </Screen>
  );
}
