export type AccountType = 'CURRENT' | 'SAVINGS' | 'SECURITIES';
export type AccountStatus = 'ACTIVE' | 'BLOCKED' | 'INACTIVE';

export interface Account {
  accountNumber: string;
  iban: string;
  name: string;
  packageId?: string;
  packageName?: string;
  balance: number;
  currency: string;
  monthlyFee?: number;
  transactionFee?: number;
  exchangeFee?: number;
  createdAt: string;
  status: AccountStatus;
  type: AccountType;
  overdraftLimit?: number; // CURRENT account specific
  interestRate?: number;   // SAVINGS account specific
}

