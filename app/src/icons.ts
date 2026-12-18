import {
  ArrowDownLeft, ArrowUpRight, Banknote, Briefcase, Bus, CircleEllipsis, CreditCard, HandCoins, HeartPulse, House,
  Landmark, ReceiptText, ShoppingBag, Smartphone, Utensils, Wallet, type LucideIcon,
} from 'lucide-react'
import type { AccountType, Tx } from './db'

export interface Look { Icon: LucideIcon; chip: string; bar: string }

const pink = { chip: 'bg-[#ffe1ee] text-[#b3245f]', bar: 'bg-[#f277a8]' }
const blue = { chip: 'bg-[#dfeeff] text-[#1c5fae]', bar: 'bg-[#62a7f2]' }
const yellow = { chip: 'bg-[#fff0c9] text-[#8a5a00]', bar: 'bg-[#f5bf3d]' }
const mint = { chip: 'bg-[#d8f6e8] text-[#13704a]', bar: 'bg-[#4cc793]' }
const violet = { chip: 'bg-[#ebe2fe] text-[#6230c4]', bar: 'bg-[#9d78ee]' }
const peach = { chip: 'bg-[#ffe6d6] text-[#a8480f]', bar: 'bg-[#f99a62]' }

export const ACCOUNT_LOOK: Record<AccountType, Look> = {
  bank: { Icon: Landmark, ...blue }, mobile: { Icon: Smartphone, ...pink },
  cash: { Icon: Banknote, ...mint }, card: { Icon: CreditCard, ...yellow },
}
export const ACCOUNT_LABEL: Record<AccountType, string> = { bank: 'Bank', mobile: 'Mobile wallet', cash: 'Cash', card: 'Card' }

const CATEGORY: Record<string, Look> = {
  Food: { Icon: Utensils, ...peach }, Transport: { Icon: Bus, ...blue }, Bills: { Icon: ReceiptText, ...yellow },
  Rent: { Icon: House, ...violet }, Shopping: { Icon: ShoppingBag, ...pink }, Health: { Icon: HeartPulse, ...mint },
  'Cashout fee': { Icon: HandCoins, ...pink }, Salary: { Icon: Wallet, ...mint }, 'Side income': { Icon: Briefcase, ...blue },
}
const OTHER: Look = { Icon: CircleEllipsis, ...violet }
const MOVE_IN: Look = { Icon: ArrowDownLeft, ...violet }
const MOVE_OUT: Look = { Icon: ArrowUpRight, ...violet }

export const categoryLook = (c?: string) => CATEGORY[c ?? ''] ?? OTHER
export const txLook = (t: Tx) => (t.type === 'transfer' ? (t.dir === 'in' ? MOVE_IN : MOVE_OUT) : categoryLook(t.category))
