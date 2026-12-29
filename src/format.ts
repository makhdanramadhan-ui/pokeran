const chipFormat = new Intl.NumberFormat('id-ID');

export const formatChips = (amount: number) => chipFormat.format(amount);
