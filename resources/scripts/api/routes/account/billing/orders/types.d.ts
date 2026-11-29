export type OrderStatus = 'pending' | 'processing' | 'expired' | 'failed' | 'processed';
export type OrderType = 'new' | 'upgrade' | 'renewal';

export interface OrderFilters {
    id?: number;
    server_id?: number;
    name?: string;
}
