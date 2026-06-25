// src/hooks/useWorkerPool.js
import { useRef, useCallback } from 'react'

const POOL_SIZE = 4 // concurrent workers

export function useWorkerPool() {
  const workers = useRef([])
  const queue = useRef([])   // pending tasks
  const busy = useRef([])    // which worker indices are busy

  const initPool = useCallback(() => {
    if (workers.current.length > 0) return
    for (let i = 0; i < POOL_SIZE; i++) {
      const w = new Worker(
        new URL('../workers/imageProcessor.worker.js', import.meta.url),
        { type: 'module' }
      )
      workers.current.push(w)
      busy.current.push(false)
    }
  }, [])

  const terminatePool = useCallback(() => {
    workers.current.forEach(w => w.terminate())
    workers.current = []
    busy.current = []
    queue.current = []
  }, [])

  const dispatch = useCallback((task) => {
    return new Promise((resolve, reject) => {
      const wrapped = { ...task, resolve, reject }
      const freeIdx = busy.current.findIndex(b => !b)
      if (freeIdx !== -1) {
        runTask(freeIdx, wrapped)
      } else {
        queue.current.push(wrapped)
      }
    })
  }, [])

  function runTask(workerIdx, task) {
    busy.current[workerIdx] = true
    const worker = workers.current[workerIdx]

    const handler = (e) => {
      worker.removeEventListener('message', handler)
      worker.removeEventListener('error', errHandler)
      busy.current[workerIdx] = false

      // pick next from queue
      if (queue.current.length > 0) {
        const next = queue.current.shift()
        runTask(workerIdx, next)
      }

      if (e.data.ok) {
        task.resolve(e.data)
      } else {
        task.reject(new Error(e.data.error))
      }
    }

    const errHandler = (err) => {
      worker.removeEventListener('message', handler)
      worker.removeEventListener('error', errHandler)
      busy.current[workerIdx] = false
      task.reject(new Error(err.message))
    }

    worker.addEventListener('message', handler)
    worker.addEventListener('error', errHandler)

    const transfer = task.arrayBuffer ? [task.arrayBuffer] : []
    worker.postMessage(task, transfer)
  }

  return { initPool, terminatePool, dispatch }
}