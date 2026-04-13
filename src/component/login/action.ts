'use server'

interface User {
    email: string | null,
    password: string | null
}

export async function loginSubmit(formData: FormData) {
    
    // const response = await fetch(`${process.env.BACKEND_URL}/auth/login`, {
    //     method: "POST",
    //     headers: {'Content-Type': 'application/json'},
    //     body: JSON.stringify({
    //         email: formData.get('email'),
    //         password: formData.get('password')
    //     })
    // })
    
    function sleep(ms: number) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    await sleep(1000)

    let user: User = {
        email: formData.get('email')?.toString() || null,
        password: formData.get('password')?.toString() || null
    }

    if (user.email === null || user.password === null) {
        throw new Error("Email and password are required")
    }

    if (!/^((?!\.)[\w-_.]*[^.])(@\w+)(\.\w+(\.\w+)?[^.\W])$/gim.test(user.email)) {
        throw new Error("Invalid email format")
    }

    if (!/^(?=.*\d)(?=.*[A-Z])(?=.*[a-z])(?=.*[^\w\d\s:])([^\s]){8,16}$/.test(user.password)) {
        throw new Error("Invalid password format")
    }

    console.log(user.email, user.password)
}
