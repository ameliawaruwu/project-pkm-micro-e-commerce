import { LucideIcon } from 'lucide-react';
import { User, Store, WithdrawalRequest, AdminPlatformStats, Order } from '../../types';

export type AdminTab =
  | 'overview'
  | 'stores'
  | 'products'
  | 'communities'
  | 'community-members'
  | 'domain-requests'
  | 'withdrawals'
  | 'orders-shipping'
  | 'transactions'
  | 'settings'
  | 'users'
  | 'tickets'
  | 'my-tickets'
  | 'approvals'
  | 'audit-log'
  | 'analytics'
  | 'ai-assistant'
  | 'curation'
  | 'shopping-assistant'
  | 'portal';

export interface AdminNavItem {
  id: AdminTab;
  label: string;
  icon: LucideIcon;
  count?: number;
  badge?: number;
}
