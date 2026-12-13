export interface AccountPackage {
  id: string;
  name: string;
  currency: string;
  type: 'CURRENT' | 'SAVINGS' | 'SECURITIES';
  monthlyPrice: number;
  transactionFee: number;
  exchangeFee: number;
  active?: boolean;
}

