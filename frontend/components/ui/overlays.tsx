'use client'

import * as Dialog from '@radix-ui/react-dialog'
import * as RadixTabs from '@radix-ui/react-tabs'
import * as RadixTooltip from '@radix-ui/react-tooltip'
import { X } from 'lucide-react'
import type { ReactElement, ReactNode } from 'react'
import { t } from '@/locales'

export function Modal({ title, description, children, trigger, open, onOpenChange, onOpenAutoFocus, onCloseAutoFocus, drawer = false, dismissible = true }: {
  title: string; description: string; children: ReactNode; trigger?: ReactElement;
  open?: boolean; onOpenChange?: (open: boolean) => void; drawer?: boolean; dismissible?: boolean;
  onOpenAutoFocus?: (event: Event) => void;
  onCloseAutoFocus?: (event: Event) => void;
}) {
  return <Dialog.Root open={open} onOpenChange={onOpenChange}>
    {trigger && <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>}
    <Dialog.Portal><Dialog.Overlay className="dialog-overlay" />
      <Dialog.Content className={drawer ? 'dialog-panel dialog-drawer' : 'dialog-panel'}
        onOpenAutoFocus={onOpenAutoFocus}
        onCloseAutoFocus={onCloseAutoFocus}
        onEscapeKeyDown={event => { if (!dismissible) event.preventDefault() }}
        onPointerDownOutside={event => { if (!dismissible) event.preventDefault() }}>
        <Dialog.Title>{title}</Dialog.Title><Dialog.Description>{description}</Dialog.Description>
        {dismissible && <Dialog.Close className="icon-button dialog-close" aria-label={t.common.close}><X size={18} aria-hidden="true" /></Dialog.Close>}
        <div className="dialog-body">{children}</div>
      </Dialog.Content>
    </Dialog.Portal>
  </Dialog.Root>
}

export function Drawer(props: Omit<Parameters<typeof Modal>[0], 'drawer'>) { return <Modal {...props} drawer /> }

export function Tabs({ label, items }: { label: string; items: { id: string; label: string; content: ReactNode; keepMounted?: true }[] }) {
  return <RadixTabs.Root defaultValue={items[0]?.id}>
    <RadixTabs.List aria-label={label} className="tab-list">{items.map(item => <RadixTabs.Trigger key={item.id} value={item.id}>{item.label}</RadixTabs.Trigger>)}</RadixTabs.List>
    {items.map(item => <RadixTabs.Content className="tab-content" key={item.id} value={item.id} forceMount={item.keepMounted}>{item.content}</RadixTabs.Content>)}
  </RadixTabs.Root>
}

export function Tooltip({ label, children }: { label: string; children: ReactElement }) {
  return <RadixTooltip.Provider delayDuration={250}><RadixTooltip.Root><RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
    <RadixTooltip.Portal><RadixTooltip.Content className="tooltip" sideOffset={8}>{label}</RadixTooltip.Content></RadixTooltip.Portal>
  </RadixTooltip.Root></RadixTooltip.Provider>
}
