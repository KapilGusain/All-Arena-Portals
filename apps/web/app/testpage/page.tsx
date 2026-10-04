import { getValues } from '../../lib/test/testdata';

async function page() {

const dataList = await getValues();

  return (
    <div className='flex flex-col items-center justify-center w-full h-full'>
        <h2>TEST PAGE</h2>
        <p>{dataList.length} items found</p>
        <p>{dataList[5].name}</p>
        <ul>
            {dataList.map((item) => (
                <li key={item.id}>
                    ID: {item.id}, Name: {item.name}
                </li>
            ))}
        </ul>
    </div>
  )
}

export default page
