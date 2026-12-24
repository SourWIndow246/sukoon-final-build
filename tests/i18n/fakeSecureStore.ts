// Stands in for expo-secure-store: a plain map, with a switch for a phone whose keystore is broken.
//   jest.mock('expo-secure-store', () => jest.requireActual('./fakeSecureStore').secureStoreMock);

export const stored = new Map<string, string>();
export const keystore = { broken: false };

const orThrow = () => {
  if (keystore.broken) throw new Error('Keystore unavailable');
};

export const secureStoreMock = {
  getItem: (name: string) => {
    orThrow();
    return stored.get(name) ?? null;
  },
  setItemAsync: async (name: string, value: string) => {
    orThrow();
    stored.set(name, value);
  },
  deleteItemAsync: async (name: string) => {
    orThrow();
    stored.delete(name);
  },
};
