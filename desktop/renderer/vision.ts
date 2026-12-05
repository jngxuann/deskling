import { useEffect, useRef, useState } from 'react'
import type { ObjectDetector, PoseLandmarker } from '@mediapipe/tasks-vision'
import { sampleInterval } from '../../src/posture'

export type Frame = {
  pose: ReturnType<PoseLandmarker['detectForVideo']>
  aspect: number
  time: number
  vessels: Array<{ x: number; y: number; w: number; h: number }>
}

export function useVision(wanted: boolean, needVessels: boolean, onFrame: (frame: Frame) => void) {
  const video = useRef<HTMLVideoElement>(null)
  const callback = useRef(onFrame)
  const objectsWanted = useRef(needVessels)
  const [status, setStatus] = useState<'off' | 'loading' | 'on' | 'error'>('off')
  const [error, setError] = useState('')
  const [objectsUnavailable, setObjectsUnavailable] = useState(false)
  callback.current = onFrame
  objectsWanted.current = needVessels

  useEffect(() => {
    const preview = video.current
    if (!wanted || !preview) {
      setStatus('off')
      setError('')
      setObjectsUnavailable(false)
      return
    }
    let active = true
    let stream: MediaStream | undefined
    let tracker: PoseLandmarker | undefined
    let detector: ObjectDetector | undefined
    let timer = 0

    function stop() {
      if (!active) return
      active = false
      window.clearTimeout(timer)
      stream?.getTracks().forEach((track) => track.stop())
      preview!.srcObject = null
      tracker?.close()
      detector?.close()
    }
    function failure(text: string) {
      if (!active) return
      stop()
      setStatus('error')
      setError(text)
    }

    async function start() {
      setStatus('loading')
      setError('')
      setObjectsUnavailable(false)
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false,
        })
        if (!active) { stream.getTracks().forEach((track) => track.stop()); return }
        stream.getVideoTracks().forEach((track) => track.addEventListener('ended',
          () => failure('The camera disconnected. Reconnect it and try again.'), { once: true }))
        preview!.srcObject = stream
        await preview!.play()
      } catch (reason) {
        failure(reason instanceof Error && ['NotAllowedError', 'SecurityError'].includes(reason.name)
          ? 'Camera permission was denied. Enable it in Windows camera privacy settings or choose a manual break.'
          : 'The camera couldn’t start. Check that it’s available or choose a manual break.')
        return
      }
      if (!active) return
      try {
        const { FilesetResolver, PoseLandmarker, ObjectDetector } = await import('@mediapipe/tasks-vision')
        const assets = await FilesetResolver.forVisionTasks('/tracking/wasm')
        if (!active) return
        const poseModel = await PoseLandmarker.createFromOptions(assets, {
          baseOptions: { modelAssetPath: '/tracking/pose.task', delegate: 'CPU' },
          runningMode: 'VIDEO', numPoses: 1,
        })
        if (!active) { poseModel.close(); return }
        tracker = poseModel
        setStatus('on')
        let lastVideo = -1
        let lastObject = -Infinity
        let requestedObjects = false
        let vessels: Frame['vessels'] = []

        function frame() {
          if (!active || !preview) return
          const time = performance.now()
          try {
            if (objectsWanted.current && !requestedObjects) {
              requestedObjects = true
              void ObjectDetector.createFromOptions(assets, {
                baseOptions: { modelAssetPath: '/tracking/objects.tflite', delegate: 'CPU' },
                runningMode: 'VIDEO', scoreThreshold: .35, categoryAllowlist: ['cup', 'bottle'],
              }).then((model) => {
                if (!active) model.close()
                else detector = model
              }).catch(() => { if (active) setObjectsUnavailable(true) })
            }
            if (preview.readyState >= 2 && preview.currentTime !== lastVideo) {
              lastVideo = preview.currentTime
              const { videoWidth: width, videoHeight: height } = preview
              const pose = poseModel.detectForVideo(preview, time)
              if (objectsWanted.current && detector && time - lastObject >= 280) {
                lastObject = time
                try {
                  vessels = detector.detectForVideo(preview, time).detections.flatMap(({ boundingBox: box }) =>
                    box ? [{ x: box.originX / width, y: box.originY / height, w: box.width / width, h: box.height / height }] : [])
                } catch {
                  detector.close()
                  detector = undefined
                  vessels = []
                  setObjectsUnavailable(true)
                }
              }
              callback.current({ pose, aspect: width / height, time, vessels: objectsWanted.current && time - lastObject < 450 ? vessels : [] })
            }
            timer = window.setTimeout(frame, sampleInterval)
          } catch {
            failure('Local tracking stopped. Restart the camera or choose a manual break.')
          }
        }
        timer = window.setTimeout(frame, 0)
      } catch {
        failure('The bundled tracker didn’t load. Restart Deskling or choose a manual break.')
      }
    }

    void start()
    return stop
  }, [wanted])

  return { video, status, error, objectsUnavailable }
}
