import { api } from '../../server/api.mjs'
export const onRequest = ({request, env}) => api(request, env)
