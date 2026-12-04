/**
 * Mục đích: nhóm gia đình — tạo nhóm, mời/nhận lời mời, vai trò, chia sẻ tài khoản, rời/chuyển quyền/giải tán.
 * Quy tắc: FAM-BR-001..012; nút không đủ quyền hiện disabled kèm lý do (FAM-BR-009); quyền và giới hạn từ cấu hình.
 * Phụ thuộc: FamilyService (qua runtime), logic/familyVm, useData (danh sách tài khoản), ui.
 */
import { hasKey, t, type MessageKey } from '@pfm/i18n';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { useHideBalances } from '@/runtime/privacyPref';
import { Alert, View } from 'react-native';
import { domainErrorKey } from '@/logic/authErrors';
import { formatDate, formatMoney } from '@/logic/format';
import { familyActions, slotsLeft, type ActionState } from '@/logic/familyVm';
import { Button, Card, Choice, Field, MoneyText, Screen, T } from '@/components/ui';
import { useData, useRuntime } from '@/runtime/AppRuntime';

/** Nút có thể bị vô hiệu kèm lý do hiển thị ngay bên dưới (không chỉ dựa vào màu). */
function GuardedButton({
  label,
  state,
  onPress,
  kind = 'secondary',
}: {
  label: string;
  state: ActionState;
  onPress: () => void;
  kind?: 'primary' | 'secondary' | 'danger';
}) {
  return (
    <View style={{ gap: 2 }}>
      <Button kind={kind} label={label} onPress={onPress} disabled={!state.enabled} />
      {!state.enabled && state.reason && (
        <T v="caption" color="inkTertiary">
          {t(state.reason)}
        </T>
      )}
    </View>
  );
}

export default function Family() {
  const router = useRouter();
  const { cfg, family, bump, userId } = useRuntime();
  const hide = useHideBalances();
  const { state } = useData();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'member' | 'viewer'>('member');
  const [err, setErr] = useState<MessageKey>();
  /** Chạy thao tác dịch vụ; lỗi nghiệp vụ hiện thành thông báo, thành công làm mới màn. */
  const run = (f: () => void): boolean => {
    try {
      f();
      setErr(undefined);
      bump();
      return true;
    } catch (e) {
      setErr(domainErrorKey(e, hasKey));
      return false;
    }
  };
  const confirm = (msg: MessageKey, onOk: () => void) =>
    Alert.alert(t(msg), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.continue'), onPress: onOk },
    ]);

  const v = family?.view() ?? null;
  /** Vai trò bị thu hồi quyền xem (qua cấu hình) thì không hiện phần này thay vì làm hỏng màn hình. */
  const sharedViews = (() => {
    try {
      return v ? (family?.sharedAccountViews() ?? []) : [];
    } catch {
      return [];
    }
  })();
  const myAccounts = state.kind === 'ready' ? state.data.accounts.filter((a) => !a.archived) : [];
  return (
    <Screen>
      <T v="pageTitle" accessibilityRole="header">
        {t('family.title')}
      </T>
      <T v="caption" color="inkTertiary">
        {t('family.local_note')}
      </T>
      {err && (
        <T v="secondary" color="error" accessibilityLiveRegion="polite">
          {t(err)}
        </T>
      )}
      {!v ? (
        <>
          <T v="secondary" color="inkSecondary">
            {t('family.none.body')}
          </T>
          <Card style={{ gap: 8 }}>
            <T v="sectionTitle" accessibilityRole="header">
              {t('family.create.title')}
            </T>
            <Field label={t('family.create.name')} value={name} onChangeText={setName} />
            <Button
              label={t('family.create.action')}
              onPress={() => run(() => family?.createGroup(name)) && setName('')}
            />
          </Card>
          {(family?.myInvites() ?? []).length > 0 && (
            <T v="sectionTitle" accessibilityRole="header">
              {t('family.my_invites')}
            </T>
          )}
          {(family?.myInvites() ?? []).map((i) => (
            <Card key={i.id} style={{ gap: 8 }}>
              <T>
                {i.groupName} · {t(`family.role.${i.role}` as MessageKey)}
              </T>
              <T v="caption" color="inkTertiary">
                {t(`family.invite.status.${i.status}` as MessageKey)} · {t('family.invite.expires')}{' '}
                {formatDate(i.expiresAt.slice(0, 10))}
              </T>
              {i.status === 'pending' && (
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Button label={t('family.accept')} onPress={() => run(() => family?.acceptInvite(i.id))} />
                  <Button
                    kind="secondary"
                    label={t('family.decline')}
                    onPress={() => run(() => family?.declineInvite(i.id))}
                  />
                </View>
              )}
            </Card>
          ))}
        </>
      ) : (
        (() => {
          const pending = v.invites.filter((i) => i.status === 'pending').length;
          const act = familyActions(v.myRole, slotsLeft(cfg, v.members.length, pending), cfg);
          return (
            <>
              <Card style={{ gap: 4 }}>
                <T v="sectionTitle">{v.group.name}</T>
                <T v="secondary" color="inkSecondary">
                  {t(`family.role.${v.myRole}` as MessageKey)}
                </T>
              </Card>

              <T v="sectionTitle" accessibilityRole="header">
                {t('family.members')} ({v.members.length})
              </T>
              {v.members.map((m) => (
                <Card key={m.userId} style={{ gap: 8 }}>
                  <T>{m.email}</T>
                  <T v="secondary" color="inkSecondary">
                    {t(`family.role.${m.role}` as MessageKey)}
                    {m.userId === userId ? ` · ${t('family.you')}` : ''}
                  </T>
                  {m.role !== 'owner' && (
                    <>
                      {act.manageMembers.enabled && (
                      <Choice
                        value={m.role}
                        onChange={(r) => run(() => family?.changeRole(m.userId, r as 'member' | 'viewer'))}
                        options={[
                          { value: 'member', label: t('family.role.member') },
                          { value: 'viewer', label: t('family.role.viewer') },
                        ]}
                      />
                      )}
                      <GuardedButton
                        label={t('family.remove')}
                        state={act.manageMembers}
                        onPress={() => confirm('family.remove.confirm', () => run(() => family?.removeMember(m.userId)))}
                      />
                      <GuardedButton
                        label={t('family.make_owner')}
                        state={act.transferOwnership}
                        onPress={() => confirm('family.make_owner.confirm', () => run(() => family?.transferOwnership(m.userId)))}
                      />
                    </>
                  )}
                </Card>
              ))}

              <Card style={{ gap: 8 }}>
                <T v="sectionTitle" accessibilityRole="header">
                  {t('family.invite.title')}
                </T>
                <Field
                  label={t('family.invite.email')}
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                />
                <Choice
                  value={role}
                  onChange={setRole}
                  options={[
                    { value: 'member', label: t('family.role.member') },
                    { value: 'viewer', label: t('family.role.viewer') },
                  ]}
                />
                <GuardedButton
                  kind="primary"
                  label={t('family.invite.send')}
                  state={act.invite}
                  onPress={() => run(() => family?.invite(email, role)) && setEmail('')}
                />
              </Card>

              {v.invites.length > 0 && (
                <T v="sectionTitle" accessibilityRole="header">
                  {t('family.invites')}
                </T>
              )}
              {v.invites.map((i) => (
                <Card key={i.id} style={{ gap: 6 }}>
                  <T>{i.email}</T>
                  <T v="caption" color="inkTertiary">
                    {t(`family.role.${i.role}` as MessageKey)} · {t(`family.invite.status.${i.status}` as MessageKey)}
                    {i.status === 'pending' ? ` · ${t('family.invite.expires')} ${formatDate(i.expiresAt.slice(0, 10))}` : ''}
                  </T>
                  {i.status === 'pending' && (
                    <GuardedButton
                      label={t('family.invite.revoke')}
                      state={act.invite.reason === 'family.reason.no_permission' ? act.invite : { enabled: true }}
                      onPress={() => run(() => family?.revokeInvite(i.id))}
                    />
                  )}
                </Card>
              ))}

              <T v="sectionTitle" accessibilityRole="header">
                {t('family.shared')}
              </T>
              <T v="label">{t('family.shared.mine')}</T>
              {myAccounts.map((a) => {
                const on = v.sharedAccounts.some((s) => s.accountId === a.id);
                return (
                  <Card key={a.id} style={{ gap: 6 }}>
                    <T>{a.name}</T>
                    <Button
                      kind="secondary"
                      label={on ? t('family.unshare') : t('family.share')}
                      onPress={() =>
                        on
                          ? run(() => family?.setAccountShared(a.id, false))
                          : confirm('family.share.confirm', () => run(() => family?.setAccountShared(a.id, true)))
                      }
                    />
                  </Card>
                );
              })}
              {sharedViews.length > 0 && (
                <>
                  <T v="label">{t('family.shared.others')}</T>
                  {sharedViews.map((s) => (
                    <Card key={s.accountId} style={{ gap: 6 }}>
                      <T>{s.name}</T>
                      <T v="caption" color="inkTertiary">
                        {t('family.shared.owner')}: {s.ownerEmail}
                      </T>
                      <MoneyText v="sectionTitle" text={formatMoney(s.balanceMinor, s.currency, cfg, hide)} />
                      {s.recent.length > 0 && (
                        <T v="label" color="inkSecondary">
                          {t('family.shared.recent')}
                        </T>
                      )}
                      {s.recent.map((r) => (
                        <View key={r.id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                          <T v="secondary" color="inkSecondary">
                            {`${formatDate(r.date)} · ${t(`txn.type.${r.type}` as MessageKey)}${r.categoryName ? ` · ${r.categoryName}` : ''}`}
                          </T>
                          <MoneyText
                            v="secondary"
                            kind={r.effectMinor < 0 ? 'expense' : 'income'}
                            text={`${r.effectMinor < 0 ? '−' : '+'}${formatMoney(Math.abs(r.effectMinor), s.currency, cfg)}`}
                          />
                        </View>
                      ))}
                      <GuardedButton
                        label={t('family.unshare')}
                        state={act.stopSharingOthers}
                        onPress={() => run(() => family?.setAccountShared(s.accountId, false))}
                      />
                    </Card>
                  ))}
                </>
              )}

              <GuardedButton
                label={t('family.leave')}
                state={act.leave}
                onPress={() => confirm('family.leave.confirm', () => run(() => family?.leave()))}
              />
              <GuardedButton
                kind="danger"
                label={t('family.disband')}
                state={act.disband}
                onPress={() => confirm('family.disband.confirm', () => run(() => family?.disband()))}
              />
            </>
          );
        })()
      )}
      <Button kind="secondary" label={t('common.back')} onPress={() => router.back()} />
    </Screen>
  );
}
