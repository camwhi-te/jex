import { AxiosError } from 'axios';
import useSWR, { SWRResponse } from 'swr';
import { withRelationships } from '@/api/routes/admin';
import { useParams } from 'react-router-dom';
import http from '@/api/http';
import {
    BillingAnalytics,
    BillingCustomer,
    BillingOrderDetail,
    BillingException,
    Category,
    DiscountCode,
    DiscountCodeType,
    Invoice,
    Order,
    Product,
    Transformers,
} from '@definitions/admin';
import { createContext, createPaginatedHook } from '@/api';

export type OrderStatus = 'pending' | 'expired' | 'failed' | 'processed';

export interface ProductValues {
    categoryUuid: string;

    name: string;
    icon: string | undefined;
    price: number;
    yearlyPrice: number | string | null;
    description: string;

    limits: {
        cpu: number;
        memory: number;
        disk: number;
        backup: number;
        database: number;
        allocation: number;
    };
}

export interface CategoryValues {
    name: string;
    icon: string;
    description: string;
    visible: boolean;
    nestId: number | null;
    eggId: number | null;
}

export interface ProductFilters {
    id?: string;
    name?: string;
    price?: number;
}

export interface CategoryFilters {
    id?: number;
    name?: string;
}

export interface OrderFilters {
    id?: number;
    name?: string;
    description?: string;
    total?: number;
    user_id?: number;
    server_id?: number;
    product_id?: number;
    status?: string;
    type?: string;
}

export interface InvoiceFilters {
    number?: string;
    user?: string;
    status?: string;
    user_id?: number;
    server_id?: number;
    order_id?: number;
}

export interface BillingExceptionFilters {
    id?: number;
    title?: string;
    order_id?: number;
    user_id?: number;
    exception_type?: string;
}

export interface DiscountCodeFilters {
    id?: number;
    code?: string;
}

export interface DiscountCodeValues {
    code: string;
    description: string;
    type: DiscountCodeType;
    value: number;
    uses?: number | null;
    active: boolean;
    expires_at?: Date | undefined;
}

export const getBillingAnalytics = (): Promise<BillingAnalytics> => {
    return new Promise((resolve, reject) => {
        http.get(`/api/application/billing/analytics`)
            .then(({ data }) => resolve(data || []))
            .catch(reject);
    });
};

export const deleteStripeKeys = (): Promise<void> => {
    return new Promise((resolve, reject) => {
        http.delete(`/api/application/billing/keys`)
            .then(() => resolve())
            .catch(reject);
    });
};

export const updateSettings = (key: string, value: any): Promise<void> => {
    return new Promise((resolve, reject) => {
        http.put(`/api/application/billing/settings`, { key, value })
            .then(() => resolve())
            .catch(reject);
    });
};

export const CategoryContext = createContext<CategoryFilters>();

export const useGetCategories = createPaginatedHook<Category, CategoryFilters>({
    url: '/api/application/billing/categories',
    swrKey: 'categories',
    context: CategoryContext,
    transformer: Transformers.toCategory,
});

export const getCategories = (): Promise<Category[]> => {
    return new Promise((resolve, reject) => {
        http.get(`/api/application/billing/categories`)
            .then(({ data }) => resolve((data.data || []).map(Transformers.toCategory)))
            .catch(reject);
    });
};

export const getCategory = async (id: number): Promise<Category> => {
    const { data } = await http.get(`/api/application/billing/categories/${id}`, {
        params: {
            include: 'products',
        },
    });

    return withRelationships(Transformers.toCategory(data), 'products');
};

export const createCategory = (values: CategoryValues): Promise<Category> => {
    return new Promise((resolve, reject) => {
        http.post(`/api/application/billing/categories`, values)
            .then(({ data }) => resolve(Transformers.toCategory(data)))
            .catch(reject);
    });
};

export const updateCategory = (id: number, values: CategoryValues): Promise<void> => {
    return new Promise((resolve, reject) => {
        http.patch(`/api/application/billing/categories/${id}`, values)
            .then(() => resolve())
            .catch(reject);
    });
};

export const deleteCategory = (id: number): Promise<void> => {
    return new Promise((resolve, reject) => {
        http.delete(`/api/application/billing/categories/${id}`)
            .then(() => resolve())
            .catch(reject);
    });
};

/**
 * Returns an SWR instance by automatically loading in the category for the currently
 * loaded route match in the admin area.
 */
export const useCategoryFromRoute = (): SWRResponse<Category, AxiosError> => {
    const params = useParams<'id'>();

    return useSWR(`/api/application/billing/categories/${params.id}`, async () => getCategory(Number(params.id)));
};

export const ProductContext = createContext<ProductFilters>();

export const useGetProducts = (id: number) =>
    createPaginatedHook<Product, ProductFilters>({
        url: `/api/application/billing/categories/${id}/products`,
        swrKey: `category:${id}:products`,
        context: ProductContext,
        transformer: Transformers.toProduct,
    })();

export const getProducts = (id: number): Promise<Product[]> => {
    return new Promise((resolve, reject) => {
        http.get(`/api/application/billing/categories/${id}/products`)
            .then(({ data }) => resolve((data.data || []).map(Transformers.toProduct)))
            .catch(reject);
    });
};

// An empty yearly price means the product can only be billed on the standard cycle.
const toProductPayload = ({ yearlyPrice, ...values }: ProductValues) => ({
    ...values,
    yearly_price: yearlyPrice === null || yearlyPrice === '' ? null : Number(yearlyPrice),
});

export const createProduct = (id: number, values: ProductValues): Promise<Product> => {
    return new Promise((resolve, reject) => {
        http.post(`/api/application/billing/categories/${id}/products`, toProductPayload(values))
            .then(({ data }) => resolve(Transformers.toProduct(data)))
            .catch(reject);
    });
};

export const getProduct = async (id: number): Promise<Product> => {
    const { data } = await http.get(`/api/application/billing/products/${id}`);

    return Transformers.toProduct(data);
};

export const updateProduct = (id: number, productId: number, values: ProductValues): Promise<void> => {
    return new Promise((resolve, reject) => {
        http.patch(`/api/application/billing/categories/${id}/products/${productId}`, toProductPayload(values))
            .then(() => resolve())
            .catch(reject);
    });
};

export const deleteProduct = (id: number, productId: number): Promise<void> => {
    return new Promise((resolve, reject) => {
        http.delete(`/api/application/billing/categories/${id}/products/${productId}`)
            .then(() => resolve())
            .catch(reject);
    });
};

/**
 * Copies a product, into its current category unless another is given.
 */
export const duplicateProduct = async (id: number, productId: number, categoryId?: number): Promise<Product> => {
    const { data } = await http.post(`/api/application/billing/categories/${id}/products/${productId}/duplicate`, {
        category_id: categoryId,
    });

    return Transformers.toProduct(data);
};

/**
 * Moves a product to another category. It keeps its ID, so existing servers keep renewing.
 */
export const transferProduct = async (id: number, productId: number, categoryId: number): Promise<Product> => {
    const { data } = await http.post(`/api/application/billing/categories/${id}/products/${productId}/transfer`, {
        category_id: categoryId,
    });

    return Transformers.toProduct(data);
};

/**
 * Copies a category (hidden until reviewed), along with its products by default.
 */
export const duplicateCategory = async (id: number, withProducts = true): Promise<Category> => {
    const { data } = await http.post(`/api/application/billing/categories/${id}/duplicate`, {
        with_products: withProducts,
    });

    return Transformers.toCategory(data);
};

/**
 * Returns an SWR instance by automatically loading in the product for the currently
 * loaded route match in the admin area.
 */
export const useProductFromRoute = (): SWRResponse<Product, AxiosError> => {
    const params = useParams<'id' | 'productId'>();

    return useSWR(`/api/application/billing/categories/${params.id}/products/${params.productId}`, async () =>
        getProduct(Number(params.productId)),
    );
};

export const OrderContext = createContext<OrderFilters>();

export const useGetOrders = createPaginatedHook<Order, OrderFilters>({
    url: '/api/application/billing/orders',
    swrKey: 'orders',
    context: OrderContext,
    transformer: Transformers.toOrder,
});

export const InvoiceContext = createContext<InvoiceFilters>();

export const useGetInvoices = createPaginatedHook<Invoice, InvoiceFilters>({
    url: '/api/application/billing/invoices',
    swrKey: 'invoices',
    context: InvoiceContext,
    transformer: Transformers.toInvoice,
});

export const downloadInvoice = (id: number, filename: string): Promise<void> => {
    return new Promise((resolve, reject) => {
        http.get(`/api/application/billing/invoices/${id}/download`, { responseType: 'blob' })
            .then(({ data }) => {
                const url = window.URL.createObjectURL(new Blob([data]));

                const link = document.createElement('a');
                link.href = url;
                link.download = filename;
                link.click();

                window.URL.revokeObjectURL(url);

                resolve();
            })
            .catch(reject);
    });
};

export const DiscountCodeContext = createContext<DiscountCodeFilters>();

export const useGetDiscountCodes = createPaginatedHook<DiscountCode, DiscountCodeFilters>({
    url: '/api/application/billing/discount-codes',
    swrKey: 'discount-codes',
    context: DiscountCodeContext,
    transformer: Transformers.toDiscountCode,
});

export const createDiscountCode = (values: DiscountCodeValues): Promise<DiscountCode> => {
    return new Promise((resolve, reject) => {
        http.post(`/api/application/billing/discount-codes`, values)
            .then(({ data }) => resolve(Transformers.toDiscountCode(data)))
            .catch(reject);
    });
};

export const updateDiscountCode = (id: number, values: DiscountCodeValues): Promise<DiscountCode> => {
    return new Promise((resolve, reject) => {
        http.patch(`/api/application/billing/discount-codes/${id}`, values)
            .then(({ data }) => resolve(Transformers.toDiscountCode(data)))
            .catch(reject);
    });
};

export const deleteDiscountCode = (id: number): Promise<void> => {
    return new Promise((resolve, reject) => {
        http.delete(`/api/application/billing/discount-codes/${id}`)
            .then(() => resolve())
            .catch(reject);
    });
};

export const BillingExceptionContext = createContext<BillingExceptionFilters>();

export const useGetBillingExceptions = createPaginatedHook<BillingException, BillingExceptionFilters>({
    url: '/api/application/billing/exceptions',
    swrKey: 'exceptions',
    context: BillingExceptionContext,
    transformer: Transformers.toBillingException,
});

export const resolveBillingException = (uuid: string): Promise<void> => {
    return new Promise((resolve, reject) => {
        http.delete(`/api/application/billing/exceptions/${uuid}`)
            .then(() => resolve())
            .catch(reject);
    });
};

export const resolveAllBillingExceptions = (): Promise<void> => {
    return new Promise((resolve, reject) => {
        http.delete(`/api/application/billing/exceptions`)
            .then(() => resolve())
            .catch(reject);
    });
};

export const importBillingConfiguration = (
    uploadedJson: object,
    override: boolean,
    ignoreDuplicates: boolean,
): Promise<void> => {
    return new Promise((resolve, reject) => {
        http.post('/api/application/billing/config/import', {
            data: uploadedJson,
            override,
            ignore_duplicates: ignoreDuplicates,
        })
            .then(() => resolve())
            .catch(error => reject(error));
    });
};

export const exportBillingConfiguration = (): Promise<void> => {
    return new Promise((resolve, reject) => {
        http.post(`/api/application/billing/config/export`, { responseType: 'blob' })
            .then(({ data }) => {
                const jsonBlob = new Blob([JSON.stringify(data, null, 2)], {
                    type: 'application/json',
                });

                const url = window.URL.createObjectURL(jsonBlob);

                const link = document.createElement('a');
                link.href = url;
                link.download = 'data.json';
                link.click();

                window.URL.revokeObjectURL(url);

                resolve();
            })
            .catch(reject);
    });
};

/**
 * A single order with everything it is connected to (customer, server, product,
 * invoice, exceptions and the server's billing history).
 */
export const useOrder = (id: number) =>
    useSWR<BillingOrderDetail, AxiosError>(`admin:billing:order:${id}`, async () => {
        const { data } = await http.get(`/api/application/billing/orders/${id}`);

        return data;
    });

/**
 * A customer's complete billing picture, for the user "Billing" tab.
 */
export const useCustomerBilling = (userId: number) =>
    useSWR<BillingCustomer, AxiosError>(`admin:billing:customer:${userId}`, async () => {
        const { data } = await http.get(`/api/application/billing/customers/${userId}`);

        return data;
    });

/* ------------------------------------------------------------- Product templates */

/** Names an egg by nest/egg name, because egg IDs differ between Panels. `egg: null` means any egg in the nest. */
export interface EggReference {
    nest: string;
    egg: string | null;
    author: string | null;
}

/** Where a template category deploys to on this Panel, or null when nothing matches. */
export interface TemplateEggMatch {
    nest_id: number;
    nest_name: string;
    egg_id: number | null;
    egg_name: string | null;
}

export interface TemplateCategorySummary {
    name: string;
    icon: string | null;
    egg_reference: EggReference | null;
    products: number | null;
    /** A category with this name already exists, so installing adds missing products to it. */
    exists: boolean;
    match: TemplateEggMatch | null;
}

export interface ProductTemplate {
    id: string;
    name: string;
    description: string | null;
    group: string;
    tags: string[];
    icon: string | null;
    categories: TemplateCategorySummary[];
    product_count: number;
    price: { min: number; max: number };
    memory: { min: number; max: number };
}

export interface ProductTemplateList {
    source: { url: string; name: string | null; repository: string | null };
    templates: ProductTemplate[];
}

export interface TemplateProduct {
    category_uuid: string;
    name: string;
    icon: string | null;
    description: string | null;
    price: number;
    yearly_price: number | null;
    limits: Product['limits'];
}

export interface ProductTemplateDetail {
    template: { id: string; name?: string; description?: string };
    categories: (TemplateCategorySummary & { uuid: string; description: string | null })[];
    products: TemplateProduct[];
}

export interface InstallTemplateOptions {
    visible: boolean;
    ignoreDuplicates: boolean;
    /** Keyed by template category UUID. */
    categories: Record<string, { nestId: number; eggId: number | null }>;
}

export const getProductTemplates = async (refresh = false): Promise<ProductTemplateList> => {
    const { data } = await http.get('/api/application/billing/templates', {
        params: refresh ? { refresh: 1 } : undefined,
    });

    return data;
};

export const getProductTemplate = async (id: string): Promise<ProductTemplateDetail> => {
    const { data } = await http.get(`/api/application/billing/templates/${id}`);

    return data;
};

export const installProductTemplate = async (
    id: string,
    { visible, ignoreDuplicates, categories }: InstallTemplateOptions,
): Promise<{ categories: number; products: number }> => {
    const { data } = await http.post(`/api/application/billing/templates/${id}/install`, {
        visible,
        ignore_duplicates: ignoreDuplicates,
        categories: Object.fromEntries(
            Object.entries(categories).map(([uuid, { nestId, eggId }]) => [uuid, { nest_id: nestId, egg_id: eggId }]),
        ),
    });

    return data.created;
};
