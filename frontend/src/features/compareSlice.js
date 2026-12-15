import { createSlice } from '@reduxjs/toolkit';

// "Add to Compare", inspired by Flipkart's product-compare checkbox - a
// purely local, session-style list (no account sync, same as Flipkart's
// own compare tray) that just needs to survive a page reload, so it's
// mirrored to local storage the same way the wishlist slice does.
export const MAX_COMPARE_ITEMS = 4;

const compareSlice = createSlice({
  name: 'compare',
  initialState: {
    items: JSON.parse(localStorage.getItem('compareItems')) || [],
  },
  reducers: {
    addToCompare: (state, action) => {
      const product = action.payload;
      if (state.items.some((item) => item.id === product.id)) return;
      if (state.items.length >= MAX_COMPARE_ITEMS) return;
      if (state.items.length > 0 && state.items[0].category !== product.category) return;
      state.items.push(product);
      localStorage.setItem('compareItems', JSON.stringify(state.items));
    },
    removeFromCompare: (state, action) => {
      state.items = state.items.filter((item) => item.id !== action.payload);
      localStorage.setItem('compareItems', JSON.stringify(state.items));
    },
    clearCompare: (state) => {
      state.items = [];
      localStorage.removeItem('compareItems');
    },
  },
});

export const { addToCompare, removeFromCompare, clearCompare } = compareSlice.actions;
export default compareSlice.reducer;
