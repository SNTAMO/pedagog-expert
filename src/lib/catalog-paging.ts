export const CATALOG_PAGE_SIZE=24;
export const catalogPagePath=(page:number)=>page===1?'/programmy':`/programmy/stranica/${page}`;
