import dayjs from 'dayjs';

export const formatCurrency = (amount, symbol = '₹') => {
  const num = Number(amount || 0);
  return `${symbol}${num.toLocaleString('en-IN', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  })}`;
};

export const formatDate = (date, fmt = 'DD MMM YYYY') => {
  if (!date) return '—';
  return dayjs(date).format(fmt);
};

export const formatDateTime = (date) => {
  if (!date) return '—';
  return dayjs(date).format('DD MMM YYYY, hh:mm A');
};

export const getErrorMessage = (err) => {
  if (err.response?.data?.errors?.length) {
    return err.response.data.errors.map((e) => e.message).join(', ');
  }
  return err.response?.data?.message || err.message || 'Something went wrong';
};
