import type { Random, WorldgenStructure } from 'deepslate-26.3'
import type { BlockPos } from './types'

/**
 * Replays the bounding-box and random-call portions of Minecraft 26.3's
 * MineshaftPieces generator. Block placement is omitted because only the
 * piece bounds and RNG sequence affect the generation-stub Y coordinate.
 *
 * Source algorithm: MineshaftStructure, MineshaftPieces, StructurePiecesBuilder.
 * This position is the structure's generation stub, not a guaranteed safe
 * point inside a corridor.
 */
type Direction = 'north' | 'south' | 'west' | 'east'
type PieceKind = 'room' | 'corridor' | 'crossing' | 'stairs'
type Bounds = {
    x0: number; y0: number; z0: number
    x1: number; y1: number; z1: number
}
type Piece = { kind: PieceKind; bounds: Bounds; depth: number; direction?: Direction }

const bounds = (x0:number,y0:number,z0:number,x1:number,y1:number,z1:number): Bounds => ({x0,y0,z0,x1,y1,z1})
const moved = (b:Bounds,x:number,y:number,z:number): Bounds =>
    bounds(b.x0+x,b.y0+y,b.z0+z,b.x1+x,b.y1+y,b.z1+z)
const intersects = (a:Bounds,b:Bounds) => a.x0<=b.x1 && a.x1>=b.x0 &&
    a.y0<=b.y1 && a.y1>=b.y0 && a.z0<=b.z1 && a.z1>=b.z0
const spanX = (b:Bounds) => b.x1-b.x0+1
const spanY = (b:Bounds) => b.y1-b.y0+1
const spanZ = (b:Bounds) => b.z1-b.z0+1

// Java's nextBoolean reads the high bit of one 48-bit RNG step.
// LegacyRandom.nextInt(2) reads that same bit.
const nextBoolean = (r:Random) => r.nextInt(2)!==0

export function findMineshaftGenerationPoint(
    chunkX:number,chunkZ:number,random:Random,
    context:WorldgenStructure.GenerationContext,type:'normal'|'mesa'
): BlockPos {
    // Minecraft consumes this random draw before constructing the first room.
    random.nextDouble()

    const room:Piece={
        kind:'room',depth:0,
        bounds:bounds(chunkX*16+2,50,chunkZ*16+2,
            chunkX*16+9+random.nextInt(6),54+random.nextInt(6),
            chunkZ*16+9+random.nextInt(6))
    }
    const pieces:Piece[]=[room]
    const collides=(candidate:Bounds)=>pieces.some(p=>intersects(p.bounds,candidate))

    const grow=(start:Piece,x:number,y:number,z:number,direction:Direction,depth:number):Piece|undefined=>{
        if(depth>8 || Math.abs(x-start.bounds.x0)>80 || Math.abs(z-start.bounds.z0)>80)return undefined
        const nextDepth=depth+1
        let piece:Piece|undefined
        const choice=random.nextInt(100)
        if(choice>=80){
            const h=random.nextInt(4)===0?6:2
            const local:Bounds=direction==='south'?bounds(-1,0,0,3,h,4)
                :direction==='west'?bounds(-4,0,-1,0,h,3)
                :direction==='east'?bounds(0,0,-1,4,h,3)
                :bounds(-1,0,-4,3,h,0)
            const candidate=moved(local,x,y,z)
            if(!collides(candidate))piece={kind:'crossing',bounds:candidate,depth:nextDepth,direction}
        }else if(choice>=70){
            const local:Bounds=direction==='south'?bounds(0,-5,0,2,2,8)
                :direction==='west'?bounds(-8,-5,0,0,2,2)
                :direction==='east'?bounds(0,-5,0,8,2,2)
                :bounds(0,-5,-8,2,2,0)
            const candidate=moved(local,x,y,z)
            if(!collides(candidate))piece={kind:'stairs',bounds:candidate,depth:nextDepth,direction}
        }else{
            for(let sections=random.nextInt(3)+2;sections>0;sections--){
                const length=sections*5
                const local:Bounds=direction==='south'?bounds(0,0,0,2,2,length-1)
                    :direction==='west'?bounds(-(length-1),0,0,0,2,2)
                    :direction==='east'?bounds(0,0,0,length-1,2,2)
                    :bounds(0,0,-(length-1),2,2,0)
                const candidate=moved(local,x,y,z)
                if(!collides(candidate)){
                    const rails=random.nextInt(3)===0
                    if(!rails)random.nextInt(23) // spider corridor roll
                    piece={kind:'corridor',bounds:candidate,depth:nextDepth,direction}
                    break
                }
            }
        }
        if(piece){
            pieces.push(piece)
            addChildren(piece,start)
        }
        return piece
    }

    const addChildren=(piece:Piece,start:Piece)=>{
        const b=piece.bounds,d=piece.depth,facing=piece.direction
        const g=(x:number,y:number,z:number,dir:Direction,depth=d)=>grow(start,x,y,z,dir,depth)
        if(piece.kind==='room'){
            const heightSpace=Math.max(1,spanY(b)-4)
            for(const dir of ['north','south','west','east'] as Direction[]){
                const length=(dir==='north'||dir==='south')?spanX(b):spanZ(b)
                let offset=0
                while(offset<length){
                    offset+=random.nextInt(length)
                    if(offset+3>length)break
                    const y=b.y0+random.nextInt(heightSpace)+1
                    if(dir==='north')g(b.x0+offset,y,b.z0-1,dir)
                    else if(dir==='south')g(b.x0+offset,y,b.z1+1,dir)
                    else if(dir==='west')g(b.x0-1,y,b.z0+offset,dir)
                    else g(b.x1+1,y,b.z0+offset,dir)
                    offset+=4
                }
            }
        }else if(piece.kind==='corridor'){
            const endChoice=random.nextInt(4)
            const endY=()=>b.y0-1+random.nextInt(3)
            if(facing==='north'){
                if(endChoice<=1)g(b.x0,endY(),b.z0-1,'north')
                else if(endChoice===2)g(b.x0-1,endY(),b.z0,'west')
                else g(b.x1+1,endY(),b.z0,'east')
            }else if(facing==='south'){
                if(endChoice<=1)g(b.x0,endY(),b.z1+1,'south')
                else if(endChoice===2)g(b.x0-1,endY(),b.z1-3,'west')
                else g(b.x1+1,endY(),b.z1-3,'east')
            }else if(facing==='west'){
                if(endChoice<=1)g(b.x0-1,endY(),b.z0,'west')
                else if(endChoice===2)g(b.x0,endY(),b.z0-1,'north')
                else g(b.x0,endY(),b.z1+1,'south')
            }else if(facing==='east'){
                if(endChoice<=1)g(b.x1+1,endY(),b.z0,'east')
                else if(endChoice===2)g(b.x1-3,endY(),b.z0-1,'north')
                else g(b.x1-3,endY(),b.z1+1,'south')
            }
            if(d<8){
                if(facing==='north'||facing==='south'){
                    for(let z=b.z0+3;z+3<=b.z1;z+=5){
                        const selection=random.nextInt(5)
                        if(selection===0)g(b.x0-1,b.y0,z,'west',d+1)
                        else if(selection===1)g(b.x1+1,b.y0,z,'east',d+1)
                    }
                }else{
                    for(let x=b.x0+3;x+3<=b.x1;x+=5){
                        const selection=random.nextInt(5)
                        if(selection===0)g(x,b.y0,b.z0-1,'north',d+1)
                        else if(selection===1)g(x,b.y0,b.z1+1,'south',d+1)
                    }
                }
            }
        }else if(piece.kind==='crossing'){
            if(facing==='north'){
                g(b.x0+1,b.y0,b.z0-1,'north')
                g(b.x0-1,b.y0,b.z0+1,'west')
                g(b.x1+1,b.y0,b.z0+1,'east')
            }else if(facing==='south'){
                g(b.x0+1,b.y0,b.z1+1,'south')
                g(b.x0-1,b.y0,b.z0+1,'west')
                g(b.x1+1,b.y0,b.z0+1,'east')
            }else if(facing==='west'){
                g(b.x0+1,b.y0,b.z0-1,'north')
                g(b.x0+1,b.y0,b.z1+1,'south')
                g(b.x0-1,b.y0,b.z0+1,'west')
            }else{
                g(b.x0+1,b.y0,b.z0-1,'north')
                g(b.x0+1,b.y0,b.z1+1,'south')
                g(b.x1+1,b.y0,b.z0+1,'east')
            }
            if(spanY(b)>3){
                if(nextBoolean(random))g(b.x0+1,b.y0+4,b.z0-1,'north')
                if(nextBoolean(random))g(b.x0-1,b.y0+4,b.z0+1,'west')
                if(nextBoolean(random))g(b.x1+1,b.y0+4,b.z0+1,'east')
                if(nextBoolean(random))g(b.x0+1,b.y0+4,b.z1+1,'south')
            }
        }else if(piece.kind==='stairs'){
            if(facing==='north')g(b.x0,b.y0,b.z0-1,'north')
            else if(facing==='south')g(b.x0,b.y0,b.z1+1,'south')
            else if(facing==='west')g(b.x0-1,b.y0,b.z0,'west')
            else g(b.x1+1,b.y0,b.z0,'east')
        }
    }
    addChildren(room,room)

    const whole=pieces.reduce((a,p)=>bounds(
        Math.min(a.x0,p.bounds.x0),Math.min(a.y0,p.bounds.y0),Math.min(a.z0,p.bounds.z0),
        Math.max(a.x1,p.bounds.x1),Math.max(a.y1,p.bounds.y1),Math.max(a.z1,p.bounds.z1)
    ),room.bounds)
    const seaLevel=(context.chunkGenerator as unknown as {settings:{seaLevel:number}}).settings.seaLevel
    let verticalShift:number
    if(type==='mesa'){
        const terrainX=whole.x0+Math.floor(spanX(whole)/2)
        const terrainZ=whole.z0+Math.floor(spanZ(whole)/2)
        const surface=context.chunkGenerator.getBaseHeight(terrainX,terrainZ,'WORLD_SURFACE_WG',context.randomState)
        const target=surface<=seaLevel?seaLevel:seaLevel+random.nextInt(surface-seaLevel+1)
        verticalShift=target-(whole.y0+Math.floor(spanY(whole)/2))
    }else{
        let topOfStructure=spanY(whole)+context.levelHeight.minY+1
        const highestAllowed=seaLevel-10
        if(topOfStructure<highestAllowed)topOfStructure+=random.nextInt(highestAllowed-topOfStructure)
        verticalShift=topOfStructure-whole.y1
    }
    return [chunkX*16+8,50+verticalShift,chunkZ*16]
}
