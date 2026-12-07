"use client"

import { motion, useScroll, useTransform } from "framer-motion";

export default function ScrollLinked() {
    const { scrollYProgress } = useScroll()
    
    // بنخلي الـ useTransform يرجع رقم مباشر من 0 لـ 1
    const scaleX = useTransform(scrollYProgress, [0, 1], [0, 1])

    return (
        <>
            <motion.div
                id="scroll-indicator"
                style={{
                    scaleX, // ربط الـ scaleX مباشرة بالفريمر موشن
                    position: "fixed",
                    left: 0,
                    right: 0,
                    height: 5,
                    transformOrigin: "0%", // نقطة بداية التحريك من الشمال
                    backgroundColor: "rgb(255, 118, 0)",
                    zIndex: 9999, // عشان يفضل ظاهر فوق العناصر
                }}
            />
            <Content />
        </>
    )
}

/**
- ==============   Utils   ================
 */

function Content() {
    return (
        <>
            
        </>
    )
}