export interface CompletionResponse {
  code: number;
  request_id: string;
  body: {
    list: string[];
    add_space: boolean;
    base_word: string;
  };
}

export function isCompletionResponse(
  response: unknown
): response is CompletionResponse {
  return (
    response instanceof Object &&
    'code' in response &&
    'body' in response &&
    'body_type' in response &&
    response.body_type === 'completion'
  );
}
