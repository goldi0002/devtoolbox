/// <reference lib="webworker" />
import { runRegexJob, type RegexJob } from '../../../utils/regexTester'

type Request = RegexJob & { id: number }

self.onmessage = (e: MessageEvent<Request>) => {
  const { id, ...job } = e.data
  self.postMessage({ id, result: runRegexJob(job) })
}
