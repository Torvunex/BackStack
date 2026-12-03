import remarkGfm from "remark-gfm";

/** MDX options shared by the lesson page and the content tests (GFM adds tables and task lists). */
export const mdxOptions = { mdxOptions: { remarkPlugins: [remarkGfm] } };
