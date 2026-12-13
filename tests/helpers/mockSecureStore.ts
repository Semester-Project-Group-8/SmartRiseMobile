const store = new Map<string, string>();

const getItem = async (key: string) => store.get(key) ?? null;
const setItem = async (key: string, value: string) => {
    store.set(key, value);
};
const deleteItem = async (key: string) => {
    store.delete(key);
};

export const secureStoreMock = {
    getItemAsync: jest.fn(getItem),
    setItemAsync: jest.fn(setItem),
    deleteItemAsync: jest.fn(deleteItem),
};

export function resetSecureStore(initial: Record<string, string> = {}) {
    store.clear();
    Object.entries(initial).forEach(([key, value]) => store.set(key, value));
    secureStoreMock.getItemAsync.mockReset();
    secureStoreMock.getItemAsync.mockImplementation(getItem);
    secureStoreMock.setItemAsync.mockReset();
    secureStoreMock.setItemAsync.mockImplementation(setItem);
    secureStoreMock.deleteItemAsync.mockReset();
    secureStoreMock.deleteItemAsync.mockImplementation(deleteItem);
}

export function readSecureStore(key: string): string | null {
    return store.get(key) ?? null;
}
