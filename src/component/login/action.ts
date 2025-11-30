'use server'

export async function loginSubmit(formData: FormData) {
    const response = await fetch(`${process.env.BACKEND_URL}/auth/login`, {
        method: "POST",
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
            email: formData.get('email'),
            password: formData.get('password')
        })
    })

    console.log(response)
}