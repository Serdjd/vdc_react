'use client'

import { useAuthStore } from "@/store/authStore";
import {useT} from "@/lib/i18n/useT";
import React from "react";
import {useFormStatus} from "react-dom";
import {loginSubmit} from "@/component/login/action";

export default function Login() {

    return(
        <LoginForm>
            <LoginButton/>
        </LoginForm>
    )
}

function LoginForm({ children } : {children: React.ReactNode }) {
    const { t } = useT('auth')

    return(
        <form method="post" className={"flex flex-col"}>
            <input name={"email"} type={"email"} placeholder={t('login.email')}/>
            <input name={"password"} type={"password"} placeholder={t('login.password')}/>
            { children }
        </form>
    )
}

function LoginButton() {
    const { t } = useT('auth')
    const { pending } = useFormStatus()
    const { login } = useAuthStore()

    return (
        <button type="submit" formAction={loginSubmit}>
            {t(pending ? 'login.button.wait' : 'login.button.text')}
        </button>
    )
}