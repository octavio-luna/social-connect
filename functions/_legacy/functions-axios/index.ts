export interface AxiosRequestConfig {
  headers?: Record<string, string>;
}

export interface AxiosResponse<T = unknown> {
  data: T;
  status: number;
}

export interface AxiosError extends Error {
  response?: {
    status?: number;
    data?: unknown;
  };
}

const axios = {
  async post<T = unknown>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<AxiosResponse<T>> {
    const response = await fetch(url, {
      method: "POST",
      headers: config?.headers,
      body: JSON.stringify(data),
    });

    const contentType = response.headers.get("content-type") ?? "";
    const responseData = (contentType.includes("application/json") ? await response.json() : await response.text()) as T;

    if (!response.ok) {
      const error = new Error(`Request failed with status code ${response.status}`) as AxiosError;
      error.response = {
        status: response.status,
        data: responseData,
      };
      throw error;
    }

    return {
      data: responseData,
      status: response.status,
    };
  },
};

export default axios;
