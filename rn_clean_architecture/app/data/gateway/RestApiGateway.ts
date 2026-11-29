import Axios, {AxiosInstance, AxiosRequestConfig, AxiosResponse} from 'axios';
import {getAppConfig} from 'data/config/Config';
import {ApiReqType, ApiResType, ErrorType} from 'common/helper/APIHelper';
import {injectable} from 'inversify';

@injectable()
export default class RestApiGateway {
  http: AxiosInstance;

  constructor() {
    const config = getAppConfig();
    this.http = Axios.create({
      baseURL: config.endpoint,
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: 20 * 1000,
    });
  }

  async request<D>(req: ApiReqType): Promise<ApiResType<D>> {
    try {
      const config = <AxiosRequestConfig>{
        method: req.method,
        url: req.path,
        params: req.params,
        data: req.body,
        headers: req.headers,
      };
      const res = await this.http.request(config);
      return this.parseData<D>(res);
    } catch (err: any) {
      return {
        status: 'failed',
        errors: this.handleError(err),
        statusCode: err?.response?.status,
      };
    }
  }

  // Prefer the server's own message, then the transport's (timeout, no
  // network), so a failure always carries a displayable { code, message }.
  handleError = (err: any): ErrorType => {
    return {
      code: String(err?.response?.status ?? err?.code ?? 'UNKNOWN'),
      message: err?.response?.data?.message ?? err?.message ?? 'Request failed',
    };
  };

  parseData<D>(res: AxiosResponse): ApiResType<D> {
    return {
      status: 'success',
      result: res?.data,
    };
  }
}
