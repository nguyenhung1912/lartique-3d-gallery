import { apiClient } from './client.js';

export interface SubscriptionResponse {
  email: string;
  alreadySubscribed: boolean;
  subscribedAt: string;
}

export const subscriberApi = {
  async subscribe(email: string): Promise<SubscriptionResponse> {
    return apiClient<SubscriptionResponse>('/subscribers', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },
};
