/**
 * Mục đích: bộ thành phần giao diện dùng chung (chữ, nút, ô nhập, thẻ, trạng thái màn hình, số tiền).
 * Quy tắc liên quan: vùng chạm >= 44pt, chữ co giãn theo cỡ chữ hệ thống, nhãn truy cập cho nút chỉ có icon, FAM-BR-009.
 * Phụ thuộc: ../theme, @pfm/i18n, react-native, lucide-react-native.
 */
import { t, type MessageKey } from '@pfm/i18n';
import { AlertCircle, Check, ChevronLeft, Eye, EyeOff, Lock, WifiOff } from 'lucide-react-native';
import React from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CategoryTile } from '@/components/categoryIcon';
import { barLayout } from '@/logic/chart';
import type { ScreenState } from '@/logic/screenState';
import { MIN_TOUCH, useTheme, type Palette, type TypeName } from '@/theme';

/** Chữ theo token; cho phép co giãn theo cỡ chữ hệ thống (mặc định của RN). */
export function T({
  v = 'body',
  color = 'ink',
  children,
  style,
  ...rest
}: React.ComponentProps<typeof Text> & { v?: TypeName; color?: keyof Palette }) {
  const th = useTheme();
  return (
    <Text {...rest} style={[th.text(v, color), style]}>
      {children}
    </Text>
  );
}

/** Màn hình có vùng an toàn, cuộn được; `scroll=false` cho màn tự quản lý danh sách. */
export function Screen({
  children,
  scroll = true,
  padded = true,
  fab,
}: {
  children: React.ReactNode;
  scroll?: boolean;
  padded?: boolean;
  /** Nút nổi (ví dụ thêm giao dịch) đặt góc dưới bên phải, không cuộn theo nội dung. */
  fab?: React.ReactNode;
}) {
  const th = useTheme();
  const pad = padded ? { paddingHorizontal: th.s.s20 } : {};
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: th.c.canvas }}>
      {/* Bàn phím không che ô nhập: iOS đẩy nội dung lên; Android đã tự co cửa sổ (adjustResize). */}
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={[{ paddingVertical: th.s.smd, gap: th.s.smd }, pad]}
          keyboardShouldPersistTaps="handled"
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[{ flex: 1 }, pad]}>{children}</View>
      )}
      </KeyboardAvoidingView>
      {fab ? (
        <View pointerEvents="box-none" style={{ position: 'absolute', right: th.s.s20, bottom: th.s.s20 }}>
          {fab}
        </View>
      ) : null}
    </SafeAreaView>
  );
}

export function Card({
  children,
  style,
  accessibilityRole,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Vai trò truy cập, ví dụ 'alert' cho khối cảnh báo. */
  accessibilityRole?: 'alert';
}) {
  const th = useTheme();
  // Card không dùng bóng: dùng viền (design system).
  return (
    <View
      accessibilityRole={accessibilityRole}
      style={[
        {
          backgroundColor: th.c.surface,
          borderRadius: th.r.md,
          borderWidth: 1,
          borderColor: th.c.hairline,
          padding: th.s.smd,
        },
        style,
      ]}
    >
      {children}
    </View>
  );
}

type BtnKind = 'primary' | 'secondary' | 'danger';
export function Button({
  label,
  onPress,
  kind = 'primary',
  disabled,
  loading,
  accessibilityHint,
}: {
  label: string;
  onPress: () => void;
  kind?: BtnKind;
  disabled?: boolean;
  loading?: boolean;
  accessibilityHint?: string;
}) {
  const th = useTheme();
  const bg = kind === 'primary' ? th.c.primary : 'transparent';
  const fg: keyof Palette =
    kind === 'primary' ? 'onPrimary' : kind === 'danger' ? 'error' : 'primary';
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 48,
        borderRadius: th.r.sm,
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: th.s.smd,
        backgroundColor: pressed && kind === 'primary' ? th.c.primaryHover : bg,
        borderWidth: kind === 'primary' ? 0 : 1,
        borderColor: kind === 'danger' ? th.c.error : th.c.borderControl,
        opacity: off ? 0.4 : 1,
      })}
    >
      {loading ? (
        <ActivityIndicator color={th.c[fg]} />
      ) : (
        <T v="button" color={fg}>
          {label}
        </T>
      )}
    </Pressable>
  );
}

/** Nút chỉ có icon: bắt buộc có nhãn truy cập và vùng chạm >= 44pt. */
export function IconButton({
  label,
  onPress,
  children,
}: {
  label: string;
  onPress: () => void;
  children: React.ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={{
        minWidth: MIN_TOUCH,
        minHeight: MIN_TOUCH,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      {children}
    </Pressable>
  );
}

export function Field({
  label,
  error,
  help,
  ...input
}: TextInputProps & { label: string; error?: MessageKey | string; help?: string }) {
  const th = useTheme();
  const msg = error ? (error.includes('.') ? t(error as MessageKey) : error) : undefined;
  return (
    <View style={{ gap: th.s.ssm }}>
      <T v="label">{label}</T>
      <TextInput
        {...input}
        accessibilityLabel={label}
        placeholderTextColor={th.c.inkTertiary}
        style={{
          minHeight: 48,
          borderRadius: th.r.sm,
          borderWidth: 1,
          borderColor: msg ? th.c.error : th.c.borderControl,
          backgroundColor: th.c.surface,
          color: th.c.ink,
          paddingHorizontal: th.s.s12,
          fontSize: 16,
        }}
      />
      {msg ? (
        <T v="secondary" color="error" accessibilityLiveRegion="polite">
          {msg}
        </T>
      ) : help ? (
        <T v="secondary" color="inkTertiary">
          {help}
        </T>
      ) : null}
    </View>
  );
}

/** Chọn một trong nhiều (phân đoạn / chip), mỗi mục >= 44pt. */
export function Choice<V extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: V; label: string; disabled?: boolean; look?: { icon: string; color: string } }[];
  value?: V;
  onChange: (v: V) => void;
  label?: string;
}) {
  const th = useTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={label}
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap: th.s.ssm }}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: on, disabled: o.disabled }}
            disabled={o.disabled}
            onPress={() => onChange(o.value)}
            style={{
              minHeight: MIN_TOUCH,
              paddingHorizontal: th.s.smd,
              borderRadius: th.r.pill,
              flexDirection: 'row',
              alignItems: 'center',
              gap: th.s.ssm,
              backgroundColor: on ? th.c.primaryTint : th.c.surface,
              borderWidth: 1,
              borderColor: on ? th.c.primary : th.c.borderControl,
              opacity: o.disabled ? 0.4 : 1,
            }}
          >
            {o.look && <CategoryTile icon={o.look.icon} color={o.look.color} size={24} />}
            <T v="secondary" color={on ? 'primary' : 'ink'}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Số tiền: màu theo loại, kèm dấu để không chỉ dựa vào màu. */
export function MoneyText({
  text,
  kind = 'neutral',
  v = 'body',
}: {
  text: string;
  kind?: 'income' | 'expense' | 'transfer' | 'neutral';
  v?: TypeName;
}) {
  const color: keyof Palette = kind === 'neutral' ? 'ink' : kind;
  return (
    <T v={v} color={color}>
      {text}
    </T>
  );
}

/** Hiển thị mọi trạng thái màn hình trừ `ready` (do màn gọi tự vẽ). */
export function StateView<D>({
  state,
  onRetry,
  empty,
  children,
}: {
  state: ScreenState<D>;
  onRetry?: () => void;
  empty?: { title: string; body: string; action?: { label: string; onPress: () => void } };
  children: (data: D) => React.ReactNode;
}) {
  const th = useTheme();
  if (state.kind === 'ready') return <>{children(state.data)}</>;
  const box = (icon: React.ReactNode, title: string, body: string, action?: React.ReactNode) => (
    <View
      style={{ alignItems: 'center', gap: th.s.s12, paddingVertical: th.s.sxl }}
      accessibilityRole="summary"
    >
      {icon}
      <T v="sectionTitle" style={{ textAlign: 'center' }}>
        {title}
      </T>
      <T v="secondary" color="inkSecondary" style={{ textAlign: 'center' }}>
        {body}
      </T>
      {action}
    </View>
  );
  if (state.kind === 'loading')
    return (
      <View style={{ padding: th.s.sxl }} accessibilityLabel={t('common.loading')}>
        <ActivityIndicator color={th.c.primary} />
      </View>
    );
  if (state.kind === 'empty')
    return box(
      null,
      empty?.title ?? '',
      empty?.body ?? '',
      empty?.action ? (
        <Button label={empty.action.label} onPress={empty.action.onPress} />
      ) : undefined,
    );
  if (state.kind === 'offline')
    return box(
      <WifiOff color={th.c.warning} size={32} />,
      t('state.offline.title'),
      t('state.offline.body'),
      onRetry && <Button kind="secondary" label={t('common.retry')} onPress={onRetry} />,
    );
  if (state.kind === 'forbidden')
    return box(
      <Lock color={th.c.inkTertiary} size={32} />,
      t('state.forbidden.title'),
      t('state.forbidden.body'),
    );
  return box(
    <AlertCircle color={th.c.error} size={32} />,
    t('state.error.title'),
    t('state.error.body'),
    onRetry && <Button kind="secondary" label={t('common.retry')} onPress={onRetry} />,
  );
}

/** Chọn nhiều mục (chip bật/tắt), mỗi mục >= 44pt. */
export function MultiChoice({
  options,
  values,
  onChange,
  label,
}: {
  options: { value: string; label: string; look?: { icon: string; color: string } }[];
  values: string[];
  onChange: (v: string[]) => void;
  label?: string;
}) {
  const th = useTheme();
  return (
    <View
      accessibilityLabel={label}
      style={{ flexDirection: 'row', flexWrap: 'wrap', gap: th.s.ssm }}
    >
      {options.map((o) => {
        const on = values.includes(o.value);
        return (
          <Pressable
            key={o.value}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            onPress={() => onChange(on ? values.filter((x) => x !== o.value) : [...values, o.value])}
            style={{
              minHeight: MIN_TOUCH,
              paddingHorizontal: th.s.smd,
              borderRadius: th.r.pill,
              flexDirection: 'row',
              alignItems: 'center',
              gap: th.s.ssm,
              backgroundColor: on ? th.c.primaryTint : th.c.surface,
              borderWidth: 1,
              borderColor: on ? th.c.primary : th.c.borderControl,
            }}
          >
            {o.look && <CategoryTile icon={o.look.icon} color={o.look.color} size={24} />}
            <T v="secondary" color={on ? 'primary' : 'ink'}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Thanh tiến độ: có nhãn truy cập dạng phần trăm; phần vượt 100% vẫn đầy thanh. */
export function ProgressBar({ pct, color = 'primary' }: { pct: number; color?: keyof Palette }) {
  const th = useTheme();
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${Math.round(pct)}%`}
      style={{ height: 8, borderRadius: 4, backgroundColor: th.c.hairline }}
    >
      <View
        style={{
          width: `${Math.min(100, Math.max(0, pct))}%`,
          height: 8,
          borderRadius: 4,
          backgroundColor: th.c[color],
        }}
      />
    </View>
  );
}

/**
 * Biểu đồ cột đơn giản (không phụ thuộc thư viện đồ họa); hỗ trợ giá trị âm.
 * Truy cập: cả biểu đồ là một phần tử có nhãn tóm tắt "nhãn: giá trị" cho từng cột.
 */
export function BarChart({
  data,
  format,
  title,
  height = 120,
}: {
  data: { label: string; value: number }[];
  format: (v: number) => string;
  title: string;
  height?: number;
}) {
  const th = useTheme();
  const lay = barLayout(
    data.map((d) => d.value),
    height,
  );
  const summary = `${title}. ${data.map((d) => `${d.label}: ${format(d.value)}`).join('; ')}`;
  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={summary}
      style={{ flexDirection: 'row', gap: th.s.ssm, alignItems: 'stretch' }}
    >
      {data.map((d, i) => {
        const b = lay.bars[i] ?? { up: 0, down: 0 };
        return (
          <View key={`${d.label}-${i}`} style={{ flex: 1, alignItems: 'center' }}>
            <View style={{ height: lay.upArea, justifyContent: 'flex-end', width: '100%' }}>
              <View
                style={{ height: b.up, backgroundColor: th.c.primary, borderTopLeftRadius: 4, borderTopRightRadius: 4 }}
              />
            </View>
            <View style={{ height: 1, width: '100%', backgroundColor: th.c.hairline }} />
            <View style={{ height: lay.downArea, width: '100%' }}>
              <View
                style={{ height: b.down, backgroundColor: th.c.error, borderBottomLeftRadius: 4, borderBottomRightRadius: 4 }}
              />
            </View>
            <T v="caption" color="inkTertiary">
              {d.label}
            </T>
          </View>
        );
      })}
    </View>
  );
}

/** Thanh tiến độ chia đoạn (ONB-02..05): `current` đoạn đầu được tô màu; có nhãn truy cập "n/tổng". */
export function SegmentBar({ total, current }: { total: number; current: number }) {
  const th = useTheme();
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={`${current}/${total}`}
      style={{ flexDirection: 'row', gap: th.s.ssm }}
    >
      {Array.from({ length: total }, (_, i) => (
        <View
          key={i}
          style={{
            flex: 1,
            height: 4,
            borderRadius: 2,
            backgroundColor: i < current ? th.c.primary : th.c.hairline,
          }}
        />
      ))}
    </View>
  );
}

/** Thẻ chọn một (có tiêu đề và mô tả phụ), vùng chạm >= 44pt; trạng thái chọn có viền và nhãn, không chỉ dựa vào màu. */
export function OptionCards<V extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: { value: V; title: string; hint?: string }[];
  value?: V;
  onChange: (v: V) => void;
  label?: string;
}) {
  const th = useTheme();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={label} style={{ gap: th.s.ssm }}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ selected: on }}
            accessibilityLabel={o.hint ? `${o.title}, ${o.hint}` : o.title}
            onPress={() => onChange(o.value)}
            style={{
              minHeight: MIN_TOUCH,
              padding: th.s.smd,
              borderRadius: th.r.md,
              backgroundColor: on ? th.c.primaryTint : th.c.surface,
              borderWidth: on ? 2 : 1,
              borderColor: on ? th.c.primary : th.c.borderControl,
            }}
          >
            <T color={on ? 'primary' : 'ink'}>{o.title}</T>
            {o.hint ? (
              <T v="secondary" color="inkSecondary">
                {o.hint}
              </T>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/**
 * Biểu đồ cột nhóm (REP-03: Thu và Chi theo tháng), giá trị không âm, cùng một thang cho mọi cột.
 * Truy cập: cả biểu đồ là một phần tử có nhãn tóm tắt; chú giải bằng chữ, không chỉ dựa vào màu; luôn kèm bảng ở màn dùng nó.
 */
export function GroupedBarChart({
  data,
  series,
  format,
  title,
  height = 140,
}: {
  data: { label: string; values: number[] }[];
  series: { name: string; color: keyof Palette }[];
  format: (v: number) => string;
  title: string;
  height?: number;
}) {
  const th = useTheme();
  const flat = data.flatMap((d) => d.values);
  const lay = barLayout(flat, height);
  const n = series.length;
  const summary = `${title}. ${data
    .map((d) => `${d.label}: ${series.map((s, i) => `${s.name} ${format(d.values[i] ?? 0)}`).join(', ')}`)
    .join('; ')}`;
  return (
    <View style={{ gap: th.s.ssm }}>
      <View style={{ flexDirection: 'row', gap: th.s.smd }}>
        {series.map((s) => (
          <View key={s.name} style={{ flexDirection: 'row', alignItems: 'center', gap: th.s.sxs }}>
            <View style={{ width: 10, height: 10, borderRadius: 2, backgroundColor: th.c[s.color] }} />
            <T v="caption" color="inkSecondary">
              {s.name}
            </T>
          </View>
        ))}
      </View>
      <View
        accessible
        accessibilityRole="image"
        accessibilityLabel={summary}
        style={{ flexDirection: 'row', gap: th.s.ssm, alignItems: 'flex-end' }}
      >
        {data.map((d, gi) => (
          <View key={`${d.label}-${gi}`} style={{ flex: 1, alignItems: 'center' }}>
            <View style={{ height, flexDirection: 'row', alignItems: 'flex-end', gap: 2, width: '100%' }}>
              {series.map((s, si) => {
                const h = lay.bars[gi * n + si]?.up ?? 0;
                return (
                  <View
                    key={s.name}
                    style={{ flex: 1, height: h, backgroundColor: th.c[s.color], borderTopLeftRadius: 3, borderTopRightRadius: 3 }}
                  />
                );
              })}
            </View>
            <View style={{ height: 1, width: '100%', backgroundColor: th.c.hairline }} />
            <T v="caption" color="inkTertiary">
              {d.label}
            </T>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Một dòng của bảng số liệu: cột đầu là nhãn, các cột sau là số căn phải; đọc thành một câu cho trình đọc màn hình. */
export function TableRow({ cells, head }: { cells: string[]; head?: boolean }) {
  const v: TypeName = head ? 'label' : 'body';
  return (
    <View
      accessible
      accessibilityLabel={cells.join(', ')}
      style={{ flexDirection: 'row', gap: 8, paddingVertical: 4 }}
    >
      {cells.map((c, i) => (
        <T key={i} v={v} style={{ flex: i === 0 ? 2 : 2, textAlign: i === 0 ? 'left' : 'right' }}>
          {c}
        </T>
      ))}
    </View>
  );
}

/** Nút nổi tròn (>= 56pt) có nhãn truy cập; dùng cho hành động chính của màn (thêm giao dịch). */
export function Fab({ label, onPress, children }: { label: string; onPress: () => void; children: React.ReactNode }) {
  const th = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={{
        width: 56,
        height: 56,
        borderRadius: 28,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: th.c.primary,
        borderWidth: 1,
        borderColor: th.c.primaryHover,
      }}
    >
      {children}
    </Pressable>
  );
}

/** Ô nhập mật khẩu có nút hiện/ẩn (AUTH-02/03); trạng thái hiện/ẩn chỉ nằm trong ô này, không lưu. */
export function PasswordField({
  label,
  error,
  help,
  ...input
}: Omit<TextInputProps, 'secureTextEntry'> & { label: string; error?: MessageKey | string; help?: string }) {
  const th = useTheme();
  const [visible, setVisible] = React.useState(false);
  const msg = error ? (error.includes('.') ? t(error as MessageKey) : error) : undefined;
  return (
    <View style={{ gap: th.s.ssm }}>
      <T v="label">{label}</T>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          minHeight: 48,
          borderRadius: th.r.sm,
          borderWidth: 1,
          borderColor: msg ? th.c.error : th.c.borderControl,
          backgroundColor: th.c.surface,
        }}
      >
        <TextInput
          {...input}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          accessibilityLabel={label}
          placeholderTextColor={th.c.inkTertiary}
          style={{ flex: 1, minHeight: 46, color: th.c.ink, paddingHorizontal: th.s.s12, fontSize: 16 }}
        />
        <IconButton
          label={visible ? t('auth.password.hide') : t('auth.password.show')}
          onPress={() => setVisible((v) => !v)}
        >
          {visible ? <EyeOff color={th.c.inkSecondary} size={20} /> : <Eye color={th.c.inkSecondary} size={20} />}
        </IconButton>
      </View>
      {msg ? (
        <T v="secondary" color="error" accessibilityLiveRegion="polite">
          {msg}
        </T>
      ) : help ? (
        <T v="secondary" color="inkTertiary">
          {help}
        </T>
      ) : null}
    </View>
  );
}

/** Hộp tích có nhãn (vùng chạm >= 44pt); nhãn là nội dung tùy ý để chèn liên kết. */
export function Checkbox({
  checked,
  onChange,
  label,
  children,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  /** Nhãn truy cập đọc bằng trình đọc màn hình. */
  label: string;
  children: React.ReactNode;
}) {
  const th = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked }}
      accessibilityLabel={label}
      onPress={() => onChange(!checked)}
      style={{ flexDirection: 'row', alignItems: 'flex-start', gap: th.s.s12, minHeight: MIN_TOUCH }}
    >
      <View
        style={{
          width: 24,
          height: 24,
          marginTop: 2,
          borderRadius: 6,
          borderWidth: 1.5,
          borderColor: checked ? th.c.primary : th.c.borderControl,
          backgroundColor: checked ? th.c.primary : th.c.surface,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {checked ? <Check color={th.c.onPrimary} size={16} /> : null}
      </View>
      <View style={{ flex: 1 }}>{children}</View>
    </Pressable>
  );
}

/** Thanh tiêu đề màn con: mũi tên quay lại, tiêu đề và (tùy chọn) một nút hành động bên phải (theo canvas). */
export function PageHeader({
  title,
  onBack,
  right,
}: {
  title: string;
  onBack: () => void;
  right?: React.ReactNode;
}) {
  const th = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: th.s.ssm, minHeight: MIN_TOUCH }}>
      <IconButton label={t('common.back')} onPress={onBack}>
        <ChevronLeft color={th.c.ink} size={24} />
      </IconButton>
      <View style={{ flex: 1 }}>
        <T v="pageTitle" accessibilityRole="header" numberOfLines={1}>
          {title}
        </T>
      </View>
      {right}
    </View>
  );
}

/** Tab gạch chân (theo canvas): mỗi tab một vùng chạm >= 44pt, tab đang chọn có gạch dưới màu chính. */
export function UnderlineTabs<V extends string>({
  value,
  onChange,
  options,
}: {
  value: V;
  onChange: (v: V) => void;
  options: Array<{ value: V; label: string }>;
}) {
  const th = useTheme();
  return (
    <View
      accessibilityRole="tablist"
      style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: th.c.hairline }}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(o.value)}
            style={{
              minHeight: MIN_TOUCH,
              paddingHorizontal: th.s.smd,
              justifyContent: 'center',
              borderBottomWidth: 2,
              borderBottomColor: on ? th.c.primary : 'transparent',
            }}
          >
            <T color={on ? 'primary' : 'inkSecondary'} style={{ fontWeight: on ? '600' : '400' }}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}
