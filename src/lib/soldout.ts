// 옵션(색상 + 사이즈) 품절 판단. 색상이 없는 상품은 색상 자리에 빈 글자("")를 쓴다.
export type SoldInfo = {
  sold_out_sizes?: string[] | null;
  sold_out_colors?: string[] | null;
  sold_out_options?: string[] | null;
};

export const optKey = (color: string, size: string) => `${color}|${size}`;

/** 이 색상 + 사이즈 조합이 품절이면 true. (예전의 사이즈별 · 색상별 품절도 함께 본다) */
export function optSold(p: SoldInfo, color: string, size: string): boolean {
  return (
    !!p.sold_out_sizes?.includes(size) ||
    (!!color && !!p.sold_out_colors?.includes(color)) ||
    !!p.sold_out_options?.includes(optKey(color, size))
  );
}
