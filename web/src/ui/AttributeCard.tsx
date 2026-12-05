import { Card } from "@astryxdesign/core/Card";
import { Icon } from "@astryxdesign/core/Icon";
import { HStack, VStack } from "@astryxdesign/core/Layout";
import { Text } from "@astryxdesign/core/Text";
import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** Height of every 3D view (and of its icon fallback): 7.5rem, as in the mockup. */
export const SCENE_HEIGHT = "calc(var(--spacing-12) * 2.5)";

export interface AttributeCardProps {
  icon: LucideIcon;
  label: string;
  /** The value, shown in the header. Omit it when the control shows the value. */
  valueText?: string;
  /** The unit, shown in the header in place of a value. */
  unitText?: string;
  control: ReactNode;
  /** The 3D view. When null (no WebGL, or the context was lost) the card shows its icon. */
  object: ReactNode | null;
  /** Shown next to the label, e.g. an InfoTip. */
  labelAddon?: ReactNode;
  /** Text under the 3D view. */
  caption?: ReactNode;
  /** Help text under the control. */
  help?: ReactNode;
}

/** The icon shown in place of a 3D view, larger than the header icon. */
export function ObjectFallback({ icon }: { icon: LucideIcon }) {
  return <Icon icon={icon} size="lg" color="secondary" />;
}

export function AttributeCard({
  icon,
  label,
  valueText,
  unitText,
  control,
  object,
  labelAddon,
  caption,
  help,
}: AttributeCardProps) {
  return (
    <Card padding={3}>
      <VStack gap={2} role="group" aria-label={label}>
        <HStack gap={1} align="center" justify="between" wrap="wrap">
          <HStack gap={1.5} align="center">
            <Icon icon={icon} size="sm" color="secondary" />
            <Text type="label" weight="bold" color="secondary">
              {label}
            </Text>
            {labelAddon}
          </HStack>
          {valueText !== undefined ? (
            <Text weight="semibold" hasTabularNumbers>
              {valueText}
            </Text>
          ) : null}
          {unitText !== undefined ? (
            <Text type="supporting" color="secondary">
              {unitText}
            </Text>
          ) : null}
        </HStack>
        <VStack role="img" aria-label={`${label} illustration`} height={SCENE_HEIGHT} hAlign="center" vAlign="center">
          {object ?? <ObjectFallback icon={icon} />}
        </VStack>
        {caption}
        {control}
        {help}
      </VStack>
    </Card>
  );
}
