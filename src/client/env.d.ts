declare module "*.css"

declare module "*?worker" {
  const WorkerConstructor: new (options?: { readonly name?: string }) => Worker
  export default WorkerConstructor
}

declare module "*?sharedworker" {
  const SharedWorkerConstructor: new (options?: { readonly name?: string }) => SharedWorker
  export default SharedWorkerConstructor
}
