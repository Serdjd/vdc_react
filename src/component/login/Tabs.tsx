"use client"

import { useState } from "react"

export default function Tabs({
    tabs,
    activeIndicatorColor = "",
    activeIndex,
    setActiveIndex
} : {
    tabs: Array<Tab>,
    activeIndicatorColor?: string,
    activeIndex: number,
    setActiveIndex: React.Dispatch<React.SetStateAction<number>>
}) {

    const tabsWidth = 100 / (tabs.length > 3 ? 3 : tabs.length)

    return(
        <div className="relative flex flex-col mx-8 mt-4 border-b-[0.5] border-b-yellow/40">
            <div className={`flex justify-center`}>
                {
                    tabs.map((tab, index) => <Tab key={index} tab={tab} handleClick={() => setActiveIndex(index)} isActive={activeIndex == index}/>)
                }
            </div>
            <span 
                className={`absolute bottom-0 h-0.5 bg-yellow transition-transform duration-300 ease-out`}
                style={{
                    transform: `translateX(${activeIndex * 100}%)`,
                    width: `${tabsWidth}%`
                }}/>
        </div>
        
    )
}

function Tab({tab, handleClick, isActive}: {tab: Tab, handleClick: () => void, isActive: boolean}) {
    return(
        <div 
            className={`flex flex-col items-center basis-sm cursor-pointer ${isActive ? 'text-white' : 'text-gray-500'}`}
            onClick={handleClick}>
            <p>{tab.label}</p>
        </div>
    )
} 

interface Tab {
    label: string,
    icon?: string
}