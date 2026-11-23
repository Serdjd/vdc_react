import Logout from "./Logout"

export default function DashBoard({ userName }: { userName?: string }) {
    return (
        <div className="w-screen h-screen flex-col items-center justify-center bg-[#101922]/80">
            <div className="ml-[30%] p-8 gap-8 flex flex-col">
                {/* title */}
                <div className="w-full flex justify-between items-start">
                    <div>
                        <h1 className="text-white text-3xl font-extralight">Inventory Dashboard</h1>
                        <p className="text-[#94A3B8] text-base font-extralight">Manage and track all assets for the VDC</p>
                    </div>
                    <div className="flex items-center gap-4">
                        { userName && <p className="text-white text-sm font-extralight">{userName}</p> }
                        <Logout/>
                    </div>
                </div>
                {/* stadistics */}
                <div className="grid grid-cols-3 gap-6">
                    <div className="p-6 bg-[#0F172A]/50 rounded-lg border-[#1E293B] border-2">
                        <div className="w-full flex justify-between items-center">
                            <div className="size-12 p-4 rounded-lg bg-[#137fec]/10">
                                <img src="/icons/music_note_24dp.svg" className="text-[#137FEC]"/>
                            </div>
                            <p className="text-base/5 font-extralight bg-[#1E293B] text-[#94A3B8] px-2 py-0.5 rounded-full">Stable</p>
                        </div>
                        <p className="text-[#94A3B8] text-lg font-extralight mt-4">Total Instruments</p>
                        <p className="text-white text-3xl font-extralight mt-1">142</p>
                    </div>
                    <div className="p-6 bg-[#0F172A]/50 rounded-lg border-[#1E293B] border-2">
                        <div className="w-full flex justify-between items-center">
                            <div className="size-12 p-4 rounded-lg bg-[#137fec]/10">
                                <img src="/icons/music_note_24dp.svg" className="text-[#137FEC]"/>
                            </div>
                            <p className="text-base/5 font-extralight bg-[#1E293B] text-[#94A3B8] px-2 py-0.5 rounded-full">Stable</p>
                        </div>
                        <p className="text-[#94A3B8] text-lg font-extralight mt-4">Total Instruments</p>
                        <p className="text-white text-3xl font-extralight mt-1">142</p>
                    </div>
                    <div className="p-6 bg-[#0F172A]/50 rounded-lg border-[#1E293B] border-2">
                        <div className="w-full flex justify-between items-center">
                            <div className="size-12 p-4 rounded-lg bg-[#137fec]/10">
                                <img src="/icons/music_note_24dp.svg" className="text-[#137FEC]"/>
                            </div>
                            <p className="text-base/5 font-extralight bg-[#1E293B] text-[#94A3B8] px-2 py-0.5 rounded-full">Stable</p>
                        </div>
                        <p className="text-[#94A3B8] text-lg font-extralight mt-4">Total Instruments</p>
                        <p className="text-white text-3xl font-extralight mt-1">142</p>
                    </div>
                </div>
                {/* table */}
                <div className="bg-[#0F172A]/50 rounded-lg border-[#1E293B] border-2 flex flex-col font-extralight divide-y-2 divide-[#1E293B]">
                    <div className="flex justify-between items-center px-6 py-4">
                        <p className="text-[#94A3B8] text-lg ">Recent Assigment</p>
                        <p className="text-[#137FEC] text-sm">View All</p>
                    </div>
                    <div className="grid auto-cols-fr grid-flow-col bg-[#1E293B]/50 text-sm text-center tracking-wide text-[#94A3B8] px-6 py-4">
                        <p>MUSICIAN</p>
                        <p>ITEM ASSIGNED</p>
                        <p>DATE ASSIGNED</p>
                        <p>CATEGORY</p>
                        <p>STATUS</p>
                    </div>
                </div>
            </div>
        </div>
    )
}