export function splitAmountByOccupants(
  totalAmount: number,
  occupantCounts: number[]
): number[] {
  const totalOccupants = occupantCounts.reduce((total, count) => total + count, 0);
  if (!Number.isFinite(totalAmount) || totalAmount <= 0 ||
      occupantCounts.length === 0 ||
      occupantCounts.some((count) => !Number.isInteger(count) || count < 1) ||
      totalOccupants < 1) {
    throw new RangeError('A positive bill amount and valid room occupancy counts are required.');
  }

  let remainingAmount = Math.round(totalAmount * 100) / 100;
  return occupantCounts.map((count, index) => {
    const share = index === occupantCounts.length - 1
      ? remainingAmount
      : Math.round((totalAmount * count / totalOccupants) * 100) / 100;
    remainingAmount = Math.round((remainingAmount - share) * 100) / 100;
    return share;
  });
}
