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
  valueText: string;
  control: ReactNode;
  /** The 3D view. When null (no WebGL, or the context was lost) the card shows its icon. */
  object: ReactNode | null;
}

/** The icon shown in place of a 3D view, larger than the header icon. */
export function ObjectFallback({ icon }: { icon: LucideIcon }) {
  return <Icon icon={icon} size="lg" color="secondary" />;
}

export function AttributeCard({ icon, label, valueText, control, object }: AttributeCardProps) {
  return (
    <Card padding={3}>
      <VStack gap={2} role="group" aria-label={label}>
        <HStack gap={1} align="center" justify="between" wrap="wrap">
          <HStack gap={1.5} align="center">
            <Icon icon={icon} size="sm" color="secondary" />
            <Text type="label" weight="bold" color="secondary">
              {label}
            </Text>
          </HStack>
          <Text weight="semibold" hasTabularNumbers>
            {valueText}
          </Text>
        </HStack>
        <VStack role="img" aria-label={`${label} illustration`} height={SCENE_HEIGHT} hAlign="center" vAlign="center">
          {object ?? <ObjectFallback icon={icon} />}
        </VStack>
        {control}
      </VStack>
    </Card>
  );
}
