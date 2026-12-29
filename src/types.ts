export type Side = 'left' | 'right'
export type Anchor =
  | 'hips' | 'chest' | 'neck' | 'chin' | 'mouth' | 'nose' | 'forehead' | 'head'
  | 'leftShoulder' | 'rightShoulder' | 'leftCheek' | 'rightCheek'

type XYZ = [number, number, number]
export type Finger = 'thumb' | 'index' | 'middle' | 'ring' | 'little'
export type HandShape = Record<Finger, [XYZ, XYZ, XYZ]>

export type HandPose = {
  shape: string
  position: {
    anchor: Anchor
    offset: XYZ
    point: 'wrist' | 'palmCenter' | `${Finger}Tip`
  }
  palm: XYZ
  fingers: XYZ
}

export type Keyframe = {
  duration: number
  right: HandPose
  left: HandPose
  face: Record<string, number>
}

export type Sign = {
  version: 1
  name: string
  keyframes: Keyframe[]
}
